# Changelog — Magazine for Pi WebUI

## 0.1.0-pi.10.8 — 12 December 2026

- Cartridges can now find more of Pi's installed tools and connected services. The owner still chooses which ones each run may use. Live checks confirmed Exa web search and page reading, and a call to the 3D Resource Kit.
- Added **Pause after cartridge** and **Continue workflow**. Pause waits for the current cartridge to finish and saves its result. Continue starts with the next cartridge. A paused run stays paused after a plugin reload.
- In the installed Pi WebUI, an operation outside the run's permissions was denied, a normal two-cartridge workflow completed, and a paused workflow continued to completion with two saved chats.
- Page Picker still cannot retrieve a browser page from a Magazine cartridge. Skills and reusable prompts can be configured, but none were installed for a live test. The [technical guide](docs/TECHNICAL-GUIDE.md#harness-capabilities-and-page-picker) explains these limits and the execution boundaries.

## 0.1.0-pi.10.7 — 29 November 2026

- **Set up → Model assignments → Upload assignments JSON** is the whole step: one `model_plan` validation, then every model selection changes together, with a short result such as “150 of 150 models assigned from … — 3 models: … (96), … (30), … (24)”. The per-cartridge list (showing previous values) is collapsed under **Show each cartridge's model**.
- A rejected file changes nothing and leaves earlier manual choices exactly as they were. Server messages now name what needs attention: both workflow names; missing, extra or duplicate cartridge IDs or the first out-of-order step; each unavailable model with its cartridge count and IDs, plus close catalogue matches as hints. Magazine never substitutes a model.
- A ZIP whose `model-assignments.json` is valid offers **Use assignments from this workflow**, applied only on request with the same check; an invalid one is explained and offers no button. If it was rejected only because Pi's model list was incomplete when the workflow was loaded (for example, Ollama not yet running), it is checked again automatically when the list changes, unless assignments are already in use.
- Robustness: non-UTF-8 files and read errors are reported by name; the upload is disabled while a file is checked; a manual setup change, edited JSON or a workflow change during the check cancels the file; a model Pi accepted but the page's list lacks triggers one catalogue refresh and otherwise changes nothing; selecting the same file again works.
- Paste (with separate Validate and Apply), export and the GPT/Claude planning brief moved under **More options**. Apply of pasted JSON uses the validated result; Prepare still revalidates against the live catalogue.
- No execution, state-format, import-limit or compatibility change. The 128 KiB assignments limit is unchanged.
- Live acceptance in the operator's Pi WebUI (SDK 1.5.2, 23 Ollama models): the operator's 150-cartridge file gave 150 of 150 (96/30/24) in 1.6 s with one validation request; a copy with an unavailable model changed nothing and named c510 and c511; no prepare or start. A separate two-cartridge throwaway workflow assigned by file to Ornith 1.5 9B prepared and completed (`MAGAZINE_FIRST_OK`, `323`; one attempt each; 510 tokens; no tools).
- Validation: JavaScript checks (14 assignment-file DOM checks, including the operator's 150-cartridge file) and Python checks (13 new assignment-file checks, including import and full validation of the operator's 150-cartridge pair with each model removed in turn) passed with no prepare, start or inference. A real headless Chrome drove the operator steps against the real service with a stand-in catalogue. The operator's live Pi WebUI was not exercised (see TODO).

## 0.1.0-pi.10.6 — 29 November 2026

- Raise the `magazine.yaml` limit from 64 KiB to 1 MiB for workflows with inline cartridge prompts. Import, listing, preview and protocol snapshots share the new boundary.
- Oversized ZIP errors identify the offending file and its limit. File-count and total expanded-content errors are reported separately.
- Retain the 8 MiB ZIP-upload limit, 4 MiB total expanded-content limit, 256-file limit, expansion-ratio checks and existing path, schema and atomic-publication protections.
- Regression checks cover the former boundary, the exact new boundary, rejection above it and import/reopen of the unchanged operator-supplied 150-cartridge ZIP. No workflow execution is part of this update. See [import limits](docs/IMPORT-LIMITS.md).
- Validation: 56 import/publication checks and 162 workflow, model-plan and protocol checks passed in network-disabled Linux containers. The pi.10.5 real-model acceptance record below remains historical; no inference was started for this patch.

## 29 November 2026 — pi.10.5 assignment-file client update

- **Set up → Model assignments (JSON) → Load model assignments JSON** accepts a local assignments file and automatically fills the model selections after full validation. Prepare and Start remain separate actions.
- The file picker is visible without opening the optional GPT/Claude planner controls. Pasted JSON still has separate Validate and Apply controls.
- Supports schema 1.0 and 1.1, UTF-8 with an optional byte-order mark, and the existing 128 KiB limit. Invalid files leave selections unchanged; late reads and validation replies cannot overwrite a newer file, edited JSON or a different workflow.
- The update changes the client and documentation only; the pi.10.5 execution service, state format and compatibility requirements are unchanged.
- Validation: 26 JavaScript checks passed, including all 127 assignments in the operator-provided example; two native-host checks were skipped because their host package was not configured. Live Windows browser acceptance was blocked by the computer-use browser policy and is not claimed.

## 0.1.0-pi.10.5 — 27 November 2026 (reviewed candidate)

- Ollama discovery supplies absent chat metadata and exact model-name fallbacks while preserving configured values.
- New SDK 1.5.2 runs resolve Pi thinking and compaction at preparation. Schema 1.1 supports independent workflow and cartridge reasoning and reusable export.
- Stale model-plan responses cannot apply over newer setup. The handover controls explain mandatory modes and the ledger shows the actual automatic-attempt policy.
- Saved-run workspace trash uses same-filesystem renames under the Magazine-owned workspace and retains a restore journal.
- SDK terminal response events remain authoritative when native context recovery removes a truncated response from active context; saved-transcript verification is retained.
- Manage updates run status and deletion eligibility during polling without replacing focused controls or confirmation dialogs.
- Native compaction start/end events cross the Python dispatch channel and are durably retained in attempt records.
- Attempt totals include reported native compaction usage once; missing compaction usage stays unavailable and makes totals incomplete.
- The C acceptance fixture requires six full bounded input reads; header-only reads no longer satisfy its context exercise.
- Linux regression, native Pi activation, Firefox scripted acceptance and all three final real-model workflows passed. See [pi.10.5 corrective notes](docs/PI105-CORRECTIVE.md).

### Confirmed fixes

| Defect | Correction |
| --- | --- |
| Truncated response incorrectly reported as NO_FINAL_ANSWER | Retain SDK message_end response and verify against saved transcript; classify as INCOMPLETE_RESPONSE. |
| Manage retained RUNNING status and disabled deletion after completion | Refresh existing row status and eligibility on polling, preserving focus and open controls. |
| Native compaction lifecycle events lost by dispatch | Forward compaction events to the Python observer and retain them in attempt records. |
| Native compaction usage omitted from totals | Count saved assistant and compaction usage once; show the compaction component and partial/unavailable usage explicitly. |

### Acceptance and limitations

The final isolated acceptance on 27 November 2026 passed 1,066 Linux regression tests (one legacy skip), 21 JavaScript/native-host tests and Firefox interface tests. Three real-model workflows committed all 28 cartridges (8/8, 8/8 and 12/12) using Qwen and Ornith 9B models. Tests covered sequential and round-robin scheduling, restart/recovery, native compaction, model/reasoning selection and deletion/restoration. A maximum of one upstream inference request was observed during the round-robin runs. Earlier failed attempts and partial usage were retained, not counted as successful attempts. The legacy pi.5 upgrade test requires its historical archive and SDK 1.0.2. Other host/SDK pairs, private external integrations and full project acceptance were not re-certified. Production installation is a separate step.

The native compaction exercise completed two compactions and committed its result in the same session. It does not establish reduced Ollama KV allocation or universal model reliability. The historical MCP EIO incident was not reproduced; no cause or fix is claimed.

## 0.1.0-pi.10.4 corrective candidate

- Folder delivery now leaves cleanup to the publication routine once it consumes the staging directory. Exports report success, identical exports are reused, and conflicting destinations keep their contents.

## 0.1.0-pi.10.3 corrective candidate

- Project checkpoints validate the report during the attempt and apply it only after Magazine verifies the published handover, output and completion.
- A trusted transaction journal ties every checkpoint to the run and attempt. Explicit recovery replays that attempt across interrupted writes.
- External services default to one authenticated read-only probe. Project operations require declared project IDs. Job lookups use receipts from the same cartridge.
- Finished Work keeps its canonical snapshot. Delivered copies redact credentials and provide an explicit browser fallback when folder delivery fails.
- See [compatibility and recovery notes](docs/PI103-CORRECTIVE.md) before starting a run prepared by pi.10.2.

## 0.1.0-pi.10.2 — 25 November 2026

- **Export Finished Work now reaches you.** It used to write only into Magazine's own Docker volume
  (`finished-work`), invisible from Windows, and said only "Finished Work export checked". The canonical copy is
  still written there first; then, by default, the export is downloaded through your browser as
  `Magazine-<workflow>-<run>.zip` (Firefox saves it in Downloads, or asks, per its own setting).
  **Manage → Finished Work exports** can switch to saving into a folder instead. The folder must be inside a
  folder mounted into Pi that Magazine may write (the workspace, `workerWritePaths` or a new `exportRoots`
  config list) and never inside Magazine/Pi data; it is shown with its Windows path. Exports are never
  overwritten: an identical re-export is reused, a different one gets a numbered folder.

## 0.1.0-pi.10.1 — 25 November 2026

Fixes found in live use of pi.10 on the owner's PC.

- **Test connection reported "Working" without contacting the service.** The Manage action passed its requirement
  in the wrong shape, so the preflight saw nothing declared and returned success. It now calls the protected API
  and reports "No check was performed" as a failure if, for any reason, nothing ran. (Start, Prepare recovery and
  Recheck dependencies were not affected: Start correctly refused with HTTP 401 for a wrong key.)
- **Connect tests the key at once** and keeps a dated Working / Not working line per service.
- **The Connector's other keys are refused by name** in the Unreal Connector row (link, browser-sync, operator,
  Resource Kit keys); the link key had been stored as the API key.

## 0.1.0-pi.10 — 25 November 2026

Lets a workflow use Unreal Connector and 3D Resource Kit safely, checks those dependencies before any model
runs, and makes project-local checkpoints deterministic. Workflows that declare none of this are unchanged.

- **Host tools through a trusted broker (`host_tools.py`).** A workflow may declare
  `requires: {services: {unreal_connector: {...}, resource_kit: {...}}}`. Its workers then get one tool,
  `magazine_host`, that forwards an allowlisted operation over the worker's private channel to the Magazine
  service. The service attaches the key, calls the fixed host (`host.docker.internal:8765/8766`), masks the key in
  every reply, and records operation, status and job/approval/plan identifiers in `host-calls/<cartridge>.jsonl`.
  Undeclared operations, project IDs outside the declared list, arbitrary URLs and `open_project_in_unreal` are
  refused. Keys live in Magazine's data folder (`host-services.json`, 0600), which workers cannot read; the
  Resource Kit key written by the Kit's own Pi pairing is reused automatically.
- **Dependency preflight.** Start, Prepare recovery and a queued run's admission call each declared service's
  protected API (not just its public schema): reachability, key accepted, optional minimum API version,
  capabilities, registered projects, key scopes and "no Unreal already running". Any failure refuses the run
  before a model is contacted, with the reason. The run view shows the last check and a **Recheck dependencies**
  button. Manage has a **Host connections** panel (connect, test, forget; keys are never shown again).
- **Deterministic project checkpoints (`checkpoint.py`).** With `project_checkpoint: {root: ...}` a step writes its
  report and calls `magazine_checkpoint`. Magazine checks the exact report bytes (JSON, matching `step_id`,
  status DONE), that the predecessor is exactly the previous step and that its report still matches the recorded
  checksum; then it backs up the old state and writes the new one atomically with read-back. Its own record
  (in the run folder) detects any later edit of the state file. Repeats of identical bytes are idempotent; a
  different report for a committed step, a skipped predecessor, or a non-DONE report is refused. With
  `required: true` (default) a cartridge's DONE is accepted only after its checkpoint commit
  (`CHECKPOINT_NOT_COMMITTED` otherwise). Runs using these features are recorded as protocol version 2, so an
  older Magazine refuses to resume them rather than skipping the checks.
- **Recovery attempts see earlier external operations.** Job, approval and plan identifiers from earlier attempts
  of the same cartridge are listed in the recovery prompt so the model queries them instead of resubmitting.
- **Pi sign-in (HTTP 401) handling.** A plain-text 401 from Pi on a read is retried once after a pause, so a
  transient rejection no longer leaves a stale "Sign in to Pi again" warning. A persistent one says whether Pi
  cleared a stale sign-in or received none, and the warning clears itself when requests succeed again. A
  state-changing action is never repeated automatically; its refusal says it may not have been carried out.

Tests: 25 new Python (20 unit, 5 end-to-end with the real Pi SDK, a sandboxed worker, a scripted provider and a
loopback Unreal Connector fixture) and 5 new client tests; the Nebula Swamp c007/c008 files are a regression
fixture.

## 0.1.0-pi.9.1 — 24 November 2026

Fixes a failure found when 0.1.0-pi.9 was installed on Docker Desktop for Windows.
The simulated tests had not caught it.

- **Workers could not start on Windows-backed folders.** Docker Desktop mounts
  Windows folders as drvfs/9p (`cache=5`). On these mounts a directory gets a new
  inode once nothing holds it open, so a Landlock rule on a directory inside such a
  mount stopped matching once the launcher closed the grant's descriptor. In the
  installed container the plugin lives at `/app/.pi-web/plugins/magazine-pi`, so
  every worker, including catalogue discovery, was refused its own `worker.mjs`.
  It exited with "Pi worker exited without a result". Grants at a mount root, such
  as `/workspace`, were not affected.

  The launcher now keeps each grant's descriptor open (close-on-exec, so the worker
  does not inherit it) for as long as it supervises the worker. Each rule therefore
  stays on the inode that later lookups reach. Nothing is granted beyond the
  existing policy. Confirmed in the installed container: with the descriptor closed,
  reading and writing a 9p subfolder was denied; with it held open, both worked.
- **A worker that dies before reporting now says why.** Its stderr goes to a file in
  its private folder, which the worker cannot replace. Its exit code or signal and
  its last error line are added to "Pi worker exited without a result":
  - credentials are masked (Authorization headers, URL user info, quoted values,
    common token shapes);
  - control characters are removed;
  - the detail is shown, but it never changes how the failure is classified.

  The file is discarded with the folder.
- The launcher raises its soft open-file limit when a policy has many grants, since
  each pinned grant holds a descriptor. If the hard limit is too low, it refuses
  clearly.
- An independent review reproduced the 9p failure with an inode-unstable FUSE
  emulation and confirmed:
  - the fix works, including for the nested tool domain;
  - pinned descriptors give a worker no access beyond its policy.

  Its minor findings are fixed in this release.

## 0.1.0-pi.9 — 24 November 2026

Repairs the Nebula Swamp incident of 24 November 2026, in which a worker model
rewrote Magazine's run state, Stop failed and the view broke
(`r.done is undefined`).

### Security and isolation
- Every worker, including catalogue discovery, now starts through `sandbox.py`.
  Linux Landlock (ABI 3 or newer) and a seccomp filter apply to the worker.
  - The worker can write only to the workspace, its own attempt folders, private
    scratch folders, specific device files and `workerWritePaths`.
  - It can neither read nor write Magazine's state, Pi's data directory or the agent
    directory. It receives copies of the model configuration.
  - Each grant is verified on the opened descriptor, which defeats symbolic links
    swapped in after validation.
- Model shell commands run in a nested Landlock "tool domain". They cannot reach
  the worker's channel to Magazine, or the attempt's session and publication folders.
- seccomp refuses UNIX sockets and datagram socket pairs, which closes Pi's control
  socket and the host token it hands out. It also refuses io_uring and
  foreign-architecture system calls.
- Workers get an allow-listed environment; `PI_WEB_*` is never passed.
- The launcher is a child subreaper: no descendant outlives its worker.
- New configuration keys: `workerSandbox` (default `required`), `workerWritePaths`,
  `workerReadPaths`, `workerEnv`. A worker that cannot be confined is not started.
- **Not covered:** network access (needs ABI 4) and signals (needs ABI 6). `chmod`
  and `utimes` are not governed by Landlock; Magazine detects and repairs
  permission changes itself.
- Each attempt's session now lives in `sessions/<attempt-id>/`. Older flat sessions
  are still read and exported.

### Reliability
- **Controller-integrity fence.** Magazine's own files and their permissions are
  sealed before each worker and verified after it exits. Any change, or a file left
  beside the run state, rejects the attempt with `CONTROLLER_STATE_MODIFIED` (no
  retry). Magazine restores its own bytes and permissions, quarantines the foreign
  bytes and halts the run normally. The service also restores owner access on every
  request and logs it to `integrity-events.jsonl`.
- **Dependable Stop.** A run whose state cannot be read is shown as STATE DAMAGED.
  Stop cancels execution first (abort, then process-group termination), records
  `run/emergency-stop.json` and reports the observed outcome. While a task is
  active, it falls back to the same path whenever durable Stop refuses or fails.
- **Repair state.** An explicit action with a preview. It quarantines the damaged
  file and always rejects the most recent attempt, plus any attempt that ran while
  the state changed. It accepts only cartridges whose commits still verify, writes
  HALTED and leaves a `repair.json` receipt. It never starts work.
- **Deterministic model failures halt at once.** Architecture and tool-support
  errors, missing models and load failures are recorded as `MODEL_INCOMPATIBLE`.
  An unreachable provider or insufficient memory (`PROVIDER_UNAVAILABLE`) gets one
  fresh retry, then halts.
- **Optional `required_paths` preflight.** Start and Prepare recovery are refused
  while a declared project folder is not mounted. The Set up preview points out
  Windows paths named in prompts.
- Result-file attempts now carry a controller-boundary statement. A final JSON object
  with status DONE or HALT satisfies Magazine's closing rule.

### Interface
- The view stays usable when a run is damaged, incomplete or from an older server,
  which fixes `r.done is undefined`. Stop stays available for damaged runs; Repair
  state appears when needed.
- **Manage → Restore points** lists each restore point's run or template, progress,
  creation time, reason and size, and whether it is protected. You can restore one,
  delete one, delete a selection, or delete all eligible items after an in-page
  confirmation. Deletion reclaims storage; nothing is deleted automatically.
  Restoring no longer leaves an empty trash folder.
- **Manage → Worker isolation** shows the confinement in force.

### Unchanged
- The 29 core engine modules and the bundled beta.5 helper keep their recorded hashes.
- The five-attempt ceiling, Antiloop, scheduler, ledger and export formats are unchanged.
- No data migration is required.
