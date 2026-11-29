# Workflow ZIP limits — pi.10.6

`magazine.yaml` may contain inline prompts or reference separate prompt files.
The maximum manifest size is now **1 MiB (1,048,576 bytes)**, matching the
existing limit for other individual files. This replaces the old 64 KiB
manifest-only cap. An oversized-file error now names the file, its size and
the applicable limit; file-count and expanded-content errors are separate.

The remaining boundaries are unchanged:

| Boundary | Limit |
| --- | --- |
| Compressed ZIP upload | 8 MiB |
| Total expanded file content | 4 MiB |
| Individual file, including `magazine.yaml` | 1 MiB |
| Files | 256 |
| Explicit and implied directory entries | 512 |
| Directory depth | 8 |
| Path length | 240 UTF-8 bytes |
| Expansion ratio for files larger than 128 KiB | 100:1 |

Unsafe paths, links, case collisions, unsupported compression, duplicate keys,
invalid schemas and conflicting imports remain rejected. Imports are validated
before atomic publication and the exact original ZIP is retained. Importing a
workflow does not prepare a run, start inference or execute cartridge prompts.

The separate model-assignments JSON limit remains 128 KiB. The 1 MiB allowance
also applies when library workflows are copied for listing, preview and protocol
validation, so a successfully imported workflow can be reopened.

## Why the old limit existed

The separate 64 KiB manifest cap is present in the older beta.5 Open WebUI helper
and the first Pi helper revision tracked in this repository (20 November 2026).
It fits the original package layout, which placed prompts in separate files;
it was unnecessarily restrictive for the later inline-prompt format. This is
an interpretation of the code and package layout, not a recovered design note.

The checked historical Magazine Simple scheduler code instead used a 16 MiB
ZIP cap and 64 MiB expanded-content cap. No 8 GB setting was found in the checked
versions; this does not establish that no such private configuration ever existed.
Multi-gigabyte YAML import is not supported by this in-memory parser.

## Verification

The tests import and reopen valid manifests above the former limit and exactly
at 1 MiB, reject files one byte over the boundary, and retain the expanded-size,
file-count, expansion-ratio and unsafe-entry protections. An optional operator
fixture reproduces rejection at 64 KiB, then imports the original 150-cartridge
ZIP with the new limit and checks every parsed prompt, cartridge order, sidecar
byte and retained ZIP without preparing or starting a run.

```sh
MAGAZINE_IMPORT_FIXTURE=/path/to/workflow.zip python -m pytest \
  tests/test_import_manifest_limits.py tests/test_import_publication.py -q
```

These are import and safety checks. They do not certify the workflow's prompts,
project paths, model availability or results, and do not count as model acceptance.

The 29 November checks passed 56 import/publication tests and 162 related workflow,
model-plan and protocol tests in disposable, network-disabled Linux containers.
