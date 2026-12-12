"""Assignment files: one-step validation, precise rejections and no execution.

The synthetic 150-cartridge pair below has the shape of an operator workflow
(schema 1.0, ordered IDs, three models, an identical ZIP sidecar) without any
private content. The operator's own pair runs only when supplied:

    MAGAZINE_IMPORT_FIXTURE=<workflow.zip> MAGAZINE_ASSIGNMENTS_FIXTURE=<assignments.json> pytest tests/test_assignment_files.py
"""
import asyncio
import base64
import copy
import io
import json
import os
import uuid
import zipfile
from pathlib import Path

import pytest
import yaml

from service import Service
from ui_support import SupportError, validate_plan

NAME = 'Synthetic Marsh — Revised'
IDS = [f'c{i:03}' for i in range(1, 151)]
MODELS = ['ollama/alpha-coder:30b', 'ollama/beta-review:14b', 'fixture/gamma-plan']


def synthetic_plan():
    return {'schema_version': '1.0', 'workflow_name': NAME, 'cartridge_ids': list(IDS),
            'cartridge_models': {cid: MODELS[i % 3] for i, cid in enumerate(IDS)}}


def synthetic_zip(plan):
    manifest = {'name': NAME, 'cartridges': [{'id': cid, 'model': 'work', 'prompt': f'Bounded synthetic task {cid}'} for cid in IDS]}
    out = io.BytesIO()
    with zipfile.ZipFile(out, 'w') as z:
        z.writestr('magazine.yaml', yaml.safe_dump(manifest, allow_unicode=True, sort_keys=False))
        z.writestr('model-assignments.json', json.dumps(plan, ensure_ascii=False, indent=2) + '\n')
    return out.getvalue()


def reject(plan, ids=IDS, available=MODELS, name=NAME):
    with pytest.raises(SupportError) as failure:
        validate_plan(plan, name, ids, set(available))
    return str(failure.value)


# ------------------------------------------------------------------ messages
def test_whole_synthetic_file_resolves_every_cartridge_exactly():
    plan = synthetic_plan()
    result = validate_plan(copy.deepcopy(plan), NAME, IDS, set(MODELS))
    assert result['cartridge_ids'] == IDS and result['cartridge_models'] == plan['cartridge_models']


def test_other_workflow_names_both_workflows():
    message = reject({**synthetic_plan(), 'workflow_name': 'Another workflow'})
    assert '“Another workflow”' in message and '“' + NAME + '”' in message


@pytest.mark.parametrize('ids, expected', [
    (IDS[:-2], ['file lists 148, workflow has 150', 'missing from the file: c149, c150']),
    (IDS + ['x9'], ['not in this workflow: x9']),
    (IDS[:1] + IDS[:-1], ['listed more than once: c001', 'missing from the file: c150']),
    (IDS[1:2] + IDS[:1] + IDS[2:], ['order differs at step 1: the file has c002, the workflow has c001']),
    ('c001', ['list of this workflow']),
])
def test_cartridge_mismatch_says_exactly_what_differs(ids, expected):
    message = reject({**synthetic_plan(), 'cartridge_ids': ids})
    for text in expected:
        assert text in message


def test_unavailable_models_are_grouped_with_counts_and_cartridges_and_never_substituted():
    available = [MODELS[0], 'ollama/beta-review:14b-q4', 'fixture/gamma-plan:latest']
    message = reject(synthetic_plan(), available=available)
    assert 'for 100 of 150 cartridges' in message
    assert '“ollama/beta-review:14b” is not in Pi\'s model list (used by 50 cartridge(s): c002, c005, c008, c011, c014 and 45 more)' in message
    assert '“fixture/gamma-plan” is not in Pi\'s model list (used by 50 cartridge(s): c003' in message
    assert 'Pi has “fixture/gamma-plan:latest”' in message  # a hint only
    assert 'No model was substituted' in message


def test_missing_models_without_default_are_listed():
    plan = synthetic_plan()
    del plan['cartridge_models']['c007'], plan['cartridge_models']['c150']
    assert '2 cartridge(s) have no model and the file has no default_model: c007, c150' in reject(plan)


def test_unknown_cartridge_and_field_are_named():
    plan = synthetic_plan()
    plan['cartridge_models']['ghost'] = MODELS[0]
    assert 'ghost' in reject(plan)
    assert '“notes”' in reject({**synthetic_plan(), 'notes': 'x'})


# ------------------------------------------------------------- end to end
@pytest.fixture
def service(tmp_path):
    svc = Service(tmp_path / 'data', {'cwd': str(tmp_path / 'workspace'), 'agentDir': str(tmp_path / 'agent'),
                                    'allowedTools': [], 'extensionPaths': []})
    svc.available = list(MODELS)

    async def catalogue():
        return {'models': [{'id': m, 'name': m, 'provider': m.split('/')[0]} for m in svc.available],
                'tools': [], 'piVersion': 'fixture'}
    svc.catalogue = catalogue
    yield svc
    asyncio.run(svc.close())


def call(svc, action, **data):
    return asyncio.run(svc.handle({'id': uuid.uuid4().hex, 'action': action, 'data': data}))


def nothing_ran(svc):
    assert call(svc, 'runs')['runs'] == []
    assert svc.scheduler.current is None and not svc.scheduler.queue


def check_pair(svc, zip_bytes, json_bytes):
    """Import, offer the sidecar, validate the separate file, and start nothing."""
    pid = call(svc, 'import', file_name='workflow.zip', file_data_b64=base64.b64encode(zip_bytes).decode())['project_id']
    library = svc.root / 'library' / pid
    before = {p.name: p.read_bytes() for p in library.iterdir() if p.is_file()}
    preview = call(svc, 'preview', project_id=pid)
    value = json.loads(json_bytes.decode('utf-8-sig'))
    ids = [c['id'] for c in preview['document']['cartridges']]
    assert preview['valid'] and preview['name'] == value['workflow_name'] and ids == value['cartridge_ids']
    expected = {cid: value['cartridge_models'].get(cid, value.get('default_model')) for cid in ids}
    if 'model-assignments.json' in before:
        assert preview['model_plan']['state'] == 'valid'
        assert preview['model_plan']['plan']['cartridge_models'] == expected
    checked = call(svc, 'model_plan', project_id=pid, plan=json_bytes.decode('utf-8-sig'))['plan']
    assert checked['cartridge_ids'] == ids and checked['cartridge_models'] == expected
    for model in sorted(set(expected.values())):
        svc.available = [m for m in sorted(set(expected.values())) if m != model]
        with pytest.raises(SupportError) as failure:
            call(svc, 'model_plan', project_id=pid, plan=json_bytes.decode('utf-8-sig'))
        users = sum(1 for m in expected.values() if m == model)
        assert f'“{model}” is not in Pi\'s model list (used by {users} cartridge(s)' in str(failure.value)
    svc.available = sorted(set(expected.values()))
    assert {p.name: p.read_bytes() for p in library.iterdir() if p.is_file()} == before
    nothing_ran(svc)
    return pid, ids, expected


def test_synthetic_150_pair_imports_validates_once_and_runs_nothing(service):
    plan = synthetic_plan()
    raw = (json.dumps(plan, ensure_ascii=False, indent=2) + '\n').encode()
    archive = synthetic_zip(plan)
    with zipfile.ZipFile(io.BytesIO(archive)) as z:
        assert z.read('model-assignments.json') == raw
    _, ids, expected = check_pair(service, archive, raw)
    assert len(ids) == 150 and len(set(expected.values())) == 3


def test_unavailable_model_rejection_names_model_through_the_service(service):
    plan = synthetic_plan()
    pid = call(service, 'import', file_name='w.zip', file_data_b64=base64.b64encode(synthetic_zip(plan)).decode())['project_id']
    service.available = MODELS[:2]
    with pytest.raises(SupportError) as failure:
        call(service, 'model_plan', project_id=pid, plan=json.dumps(plan))
    assert '“fixture/gamma-plan” is not in Pi\'s model list (used by 50 cartridge(s)' in str(failure.value)
    preview = call(service, 'preview', project_id=pid)
    assert preview['model_plan']['state'] == 'invalid' and 'fixture/gamma-plan' in preview['model_plan']['error']
    nothing_ran(service)


@pytest.mark.skipif(not (os.environ.get('MAGAZINE_IMPORT_FIXTURE') and os.environ.get('MAGAZINE_ASSIGNMENTS_FIXTURE')),
                    reason='operator workflow ZIP and assignments JSON not supplied')
def test_operator_pair_validates_completely_without_inference(service):
    archive = Path(os.environ['MAGAZINE_IMPORT_FIXTURE']).read_bytes()
    raw = Path(os.environ['MAGAZINE_ASSIGNMENTS_FIXTURE']).read_bytes()
    value = json.loads(raw.decode('utf-8-sig'))
    # Pi's live catalogue is not available here: offer exactly the file's model IDs, then remove each in turn.
    service.available = sorted(set(value['cartridge_models'].values()) | ({value['default_model']} if value.get('default_model') else set()))
    with zipfile.ZipFile(io.BytesIO(archive)) as z:
        sidecar = z.read('model-assignments.json') if 'model-assignments.json' in z.namelist() else None
    pid, ids, expected = check_pair(service, archive, raw)
    if sidecar is not None:
        assert sidecar == raw, 'the ZIP sidecar differs from the separate assignments file'
    assert len(ids) == len(value['cartridge_ids'])
    nothing_ran(service)
