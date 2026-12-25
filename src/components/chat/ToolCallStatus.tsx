import type { ToolInvocation } from "ai";
import { Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";

type Status = "pending" | "success" | "error";

// [pending, success, error] wording for each command
const VERBS: Record<string, Record<string, [string, string, string]>> = {
  str_replace_editor: {
    create: ["Creating", "Created", "Couldn't create"],
    str_replace: ["Editing", "Edited", "Couldn't edit"],
    insert: ["Editing", "Edited", "Couldn't edit"],
    view: ["Reading", "Read", "Couldn't read"],
  },
  file_manager: {
    rename: ["Renaming", "Renamed", "Couldn't rename"],
    delete: ["Deleting", "Deleted", "Couldn't delete"],
  },
};

const MOVE_VERBS: [string, string, string] = ["Moving", "Moved", "Couldn't move"];

const STATUS_INDEX = { pending: 0, success: 1, error: 2 } as const;

function getFileName(path: string) {
  return path.split("/").filter(Boolean).pop();
}

function getStatus(tool: ToolInvocation): Status {
  if (tool.state !== "result") return "pending";

  // Tools report failures in their result: the editor returns a message,
  // file_manager returns { success: false }.
  const { result } = tool;
  const failed =
    typeof result === "string"
      ? /^(Error:|File not found:)/.test(result)
      : result?.success === false;
  return failed ? "error" : "success";
}

export function getToolCallMessage(tool: ToolInvocation): string {
  const index = STATUS_INDEX[getStatus(tool)];
  // Args can be missing or incomplete, e.g. while a call is still streaming
  const { command, path, new_path: newPath } = tool.args ?? {};
  const verbs = VERBS[tool.toolName]?.[command];

  if (!verbs || typeof path !== "string") {
    const label = VERBS[tool.toolName]
      ? "project files"
      : tool.toolName.replace(/_/g, " ");
    return `${["Working on", "Finished", "Couldn't finish"][index]} ${label}`;
  }

  const fileName = getFileName(path) ?? "project files";

  if (command === "rename" && typeof newPath === "string") {
    const newName = getFileName(newPath);
    return newName === fileName
      ? `${MOVE_VERBS[index]} ${fileName} to ${newPath}`
      : `${verbs[index]} ${fileName} to ${newName}`;
  }

  return `${verbs[index]} ${fileName}`;
}

interface ToolCallStatusProps {
  toolInvocation: ToolInvocation;
}

export function ToolCallStatus({ toolInvocation }: ToolCallStatusProps) {
  const status = getStatus(toolInvocation);

  return (
    <div
      className="inline-flex items-center gap-2 mt-2 px-3 py-1.5 bg-neutral-50 rounded-lg text-xs border border-neutral-200"
      title={toolInvocation.args?.path}
    >
      {status === "pending" ? (
        <Loader2 className="w-3 h-3 animate-spin text-blue-600" />
      ) : (
        <div
          className={cn(
            "w-2 h-2 rounded-full",
            status === "success" ? "bg-emerald-500" : "bg-red-500"
          )}
        />
      )}
      <span className="text-neutral-700">
        {getToolCallMessage(toolInvocation)}
      </span>
    </div>
  );
}
