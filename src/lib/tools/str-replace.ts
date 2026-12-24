import { tool } from "ai";
import { z } from "zod";
import { VirtualFileSystem } from "@/lib/file-system";

const TextEditorParameters = z.object({
  command: z.enum(["view", "create", "str_replace", "insert"]),
  path: z.string().describe("Absolute path, e.g. /App.jsx"),
  file_text: z
    .string()
    .optional()
    .describe("Required for create: the full file content"),
  insert_line: z.number().optional().describe("Required for insert"),
  new_str: z
    .string()
    .optional()
    .describe("Required for str_replace and insert"),
  old_str: z.string().optional().describe("Required for str_replace"),
  view_range: z
    .array(z.number())
    .optional()
    .describe("Optional for view: [start, end] lines; end -1 means end of file"),
});

export const buildStrReplaceTool = (fileSystem: VirtualFileSystem) => {
  // A regular tool rather than Anthropic's provider-defined text editor: current
  // models only accept text_editor_20250728, which @ai-sdk/anthropic v1 can't send.
  return tool({
    description:
      "View, create and edit files in the virtual file system. Commands: " +
      "`view` shows a file with line numbers, or lists a directory; " +
      "`create` writes a new file and fails if the path already exists; " +
      "`str_replace` replaces every exact occurrence of old_str with new_str; " +
      "`insert` adds new_str after line insert_line (0 inserts at the start).",
    parameters: TextEditorParameters,
    execute: async ({
      command,
      path,
      file_text,
      insert_line,
      new_str,
      old_str,
      view_range,
    }: z.infer<typeof TextEditorParameters>) => {
      switch (command) {
        case "view":
          return fileSystem.viewFile(
            path,
            view_range as [number, number] | undefined
          );

        case "create":
          return fileSystem.createFileWithParents(path, file_text || "");

        case "str_replace":
          return fileSystem.replaceInFile(path, old_str || "", new_str || "");

        case "insert":
          return fileSystem.insertInFile(path, insert_line || 0, new_str || "");
      }
    },
  });
};
