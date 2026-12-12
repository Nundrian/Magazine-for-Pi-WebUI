# Harness capabilities in Magazine workers

Magazine retains one fresh saved Pi SDK session per cartridge. Its tool picker
still selects exact tool names, and the plugin's `allowedTools` list remains the
owner's execution boundary. The catalogue reports all discovered tool names in
`discovered_tools` while `tools` remains the authorised selection list.

In private `config.json`, name reviewed local extension files in
`workerExtensionPaths`. Pi loads those exact paths inside the existing Landlock
worker boundary. Installing another extension does not execute it automatically:
review it and add its path to this list, then add its registered tool names to
`allowedTools` if cartridges may select them. The catalogue also reports names
in the agent's `extensions` directory as `installed_extensions` without loading
those candidates. This works for future compatible local extensions without a
Magazine source change. Remote package installation is not enabled.
Pi's `builtin:codemode` can be listed explicitly; Magazine disables its
separate model API so a codemode script stays within the selected tool surface.

Use `workerSkillPaths` and `workerPromptTemplatePaths` for reviewed local Pi
skills and prompt templates. They remain out of worker sessions by default.
Only explicitly configured paths are loaded. A cartridge beginning with a Pi
skill or template command may expand it; the saved session must still contain
exactly one user message and match the SDK's delivered prompt.

Use `workerMcpServers` for names already present in Pi's global `mcp.json`.
Magazine copies only those entries into the per-worker private agent directory
and exposes them through Pi's built-in `tool_search` and MCP extensions. It
forces deferred exposure for the worker. The MCP entries are copied only for a
cartridge that selects `tool_search`; discovery alone does not grant a cartridge
MCP access. Add `tool_search` to `allowedTools` before selecting it in a run.
One selected `tool_search` reaches all servers listed in `workerMcpServers`, so
authorise that list as a unit. The existing credential broker remains the
preferred path for Unreal Connector and 3D Resource Kit because it checks
declared operations, projects, and approval receipts and keeps their keys away
from workers.

The worker's file sandbox still protects Pi and Magazine state. Extension and
MCP calls can perform remote actions, so their own service permissions and the
Magazine owner allowlists must be reviewed before use. An ordinary Pi WebUI
browser integration is not automatically inherited by a separate SDK session;
it must be exposed as an installed compatible extension or MCP server.
