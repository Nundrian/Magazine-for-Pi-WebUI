# Pause and Continue

**Pause after cartridge** records a durable scheduler request. The current
cartridge, including its tool calls and verification, finishes normally. When
another cartridge remains, Magazine commits the result, retires the execution
claim, and displays **PAUSED** with the next cartridge still READY. A run
waiting for its first scheduler turn pauses immediately. Other Magazines may
use the scheduler while one is paused.

**Continue workflow** performs the normal model, tool, dependency, checkpoint
and permission admission checks, then begins the next cartridge in a fresh
saved Pi session. It does not replay a committed cartridge. A paused queue
entry survives a plugin reload and never starts unattended. An unexpected
interruption during a cartridge still follows the existing HALTED recovery
path; inspect it and Prepare recovery before another Start.

If the current cartridge is the last one, Magazine completes normally and
the pending Pause request has no remaining work to hold. STOP retains its
existing cancellation semantics. A started run that is fully paused has no
active worker to STOP; Continue before using STOP.
