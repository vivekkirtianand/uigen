import type { ToolCallRepairFunction, ToolSet } from "ai";

const EDITOR_COMMANDS = ["view", "create", "str_replace", "insert"];

/**
 * An invalid tool call aborts the whole response. Smaller models often send an
 * editor command such as "create" to file_manager (or to a made-up tool), so
 * route those to str_replace_editor. Anything else is left to fail.
 */
export const repairToolCall: ToolCallRepairFunction<ToolSet> = async ({
  toolCall,
}) => {
  if (toolCall.toolName === "str_replace_editor") return null;

  let args: any;
  try {
    args = JSON.parse(toolCall.args);
  } catch {
    return null;
  }

  if (!EDITOR_COMMANDS.includes(args?.command)) return null;
  return { ...toolCall, toolName: "str_replace_editor" };
};
