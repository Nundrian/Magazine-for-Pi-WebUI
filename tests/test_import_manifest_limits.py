"""Bounded inline-manifest imports; no model calls or project writes."""
import asyncio
import base64
import io
import os
import zipfile
from pathlib import Path

import pytest
import yaml

import beta5_helpers as h
from service import Service


@pytest.fixture
def library(tmp_path):
    service = Service(tmp_path / 'state', {'cwd': str(tmp_path / 'workspace'),
                                         'agentDir': str(tmp_path / 'agent')})
    yield service, service.root / 'library'
    asyncio.run(service.close())


def archive(files, compression=zipfile.ZIP_STORED):
    out = io.BytesIO()
    with zipfile.ZipFile(out, 'w', compression=compression) as z:
        for name, data in files.items():
            z.writestr(name, data)
    return base64.b64encode(out.getvalue()).decode('ascii')


def manifest(size):
    raw = b'name: Inline\ncartridges:\n- {id: one, model: work, prompt: Exact prompt}\n#'
    assert size >= len(raw)
    return raw + b'x' * (size - len(raw))


@pytest.mark.parametrize('size', [64 * 1024 + 1, 1024 * 1024])
def test_inline_manifest_imports_and_reopens_through_new_boundary(library, size):
    service, root = library
    raw = manifest(size)
    result = h._library_import(str(root), 'Inline.zip', archive({'magazine.yaml': raw}))
    assert result['imported'] and result['cartridge_count'] == 1
    assert (root / result['project_id'] / 'magazine.yaml').read_bytes() == raw
    reopened = h._library_preview(str(root), result['project_id'])
    assert reopened['valid'] and reopened['document']['cartridges'][0]['prompt'] == 'Exact prompt'
    assert h._library_list(str(root))['workflows'][0]['valid']
    assert service.scheduler.current is None and not service.scheduler.queue
    assert not list((service.root / 'runs').iterdir())


@pytest.mark.parametrize('name', ['magazine.yaml', 'wrapper/magazine.yaml', 'prompt.md'])
def test_oversized_files_name_the_file_and_limit_before_publication(library, name):
    _, root = library
    with pytest.raises(h._LibraryError, match=r'1024 KiB') as error:
        h._library_import(str(root), 'Oversize.zip', archive({name: b'x' * (1024 * 1024 + 1)}))
    assert error.value.status_code == 413 and name in str(error.value)
    assert not list(root.iterdir())


def test_preview_snapshot_still_rejects_oversized_manifest(library, tmp_path):
    _, root = library
    source = root / 'oversized'
    source.mkdir()
    (source / 'magazine.yaml').write_bytes(b'x' * (1024 * 1024 + 1))
    target = tmp_path / 'snapshot'
    target.mkdir()
    fd = os.open(source, os.O_RDONLY | os.O_DIRECTORY | os.O_NOFOLLOW)
    try:
        with pytest.raises(h._LibraryError, match=r"magazine.yaml.*1024 KiB"):
            h._library_copy_tree(fd, target, {'entries': 0, 'files': 0, 'bytes': 0})
    finally:
        os.close(fd)
    assert not list(target.iterdir())


@pytest.mark.parametrize('kind, message', [('total', '4 MiB'), ('count', '256-file'),
                                         ('ratio', 'expansion ratio')])
def test_other_archive_bounds_are_unchanged(library, kind, message):
    _, root = library
    files = {'magazine.yaml': manifest(100)}
    compression = zipfile.ZIP_STORED
    if kind == 'total':
        files.update({f'asset-{n}': b'x' * (1024 * 1024) for n in range(4)})
    elif kind == 'count':
        files.update({f'asset-{n}': b'x' for n in range(256)})
    else:
        files['prompt.md'] = b'x' * (200 * 1024)
        compression = zipfile.ZIP_DEFLATED
    with pytest.raises(h._LibraryError, match=message) as error:
        h._library_import(str(root), 'Bounded.zip', archive(files, compression))
    assert error.value.status_code == 413 and not list(root.iterdir())


@pytest.mark.skipif(not os.environ.get('MAGAZINE_IMPORT_FIXTURE'), reason='operator ZIP not supplied')
def test_operator_inline_zip_preserves_all_prompts_and_assignments(library, monkeypatch):
    service, root = library
    raw = Path(os.environ['MAGAZINE_IMPORT_FIXTURE']).read_bytes()
    encoded = base64.b64encode(raw).decode('ascii')
    with zipfile.ZipFile(io.BytesIO(raw)) as z:
        original = {i.filename: z.read(i) for i in z.infolist()}
    parsed = yaml.safe_load(original['magazine.yaml'])
    with monkeypatch.context() as old:
        old.setattr(h, '_LIBRARY_MAX_MANIFEST_BYTES', 64 * 1024)
        with pytest.raises(h._LibraryError, match='magazine.yaml') as failure:
            h._library_import(str(root), 'Operator.zip', encoded)
        assert failure.value.status_code == 413
    result = h._library_import(str(root), 'Operator.zip', encoded)
    assert result['imported'] and result['cartridge_count'] == len(parsed['cartridges']) == 150
    for name, data in original.items():
        assert (root / result['project_id'] / name).read_bytes() == data
    reopened = h._library_preview(str(root), result['project_id'])
    assert reopened['valid'] and reopened['name'] == parsed['name']
    assert [c['prompt'] for c in reopened['document']['cartridges']] == [c['prompt'] for c in parsed['cartridges']]
    assert reopened['order'] == [c['id'] for c in parsed['cartridges']]
    document, protocol = service.library_protocol(result['project_id'])
    assert document == reopened['document'] and protocol['required_paths'] == parsed['required_paths']
    assert any(p.read_bytes() == raw for p in (service.root / 'input-zips').glob('*.zip'))
    assert service.scheduler.current is None and not service.scheduler.queue
    assert not list((service.root / 'runs').iterdir())
