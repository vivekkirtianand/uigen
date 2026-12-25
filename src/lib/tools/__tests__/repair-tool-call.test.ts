import { expect, test } from "vitest";
import { repairToolCall } from "../repair-tool-call";

const repair = (toolName: string, args: string) =>
  repairToolCall({
    toolCall: { toolCallType: "function", toolCallId: "1", toolName, args },
  } as any);

test("routes editor commands sent to file_manager to the editor", async () => {
  const args = JSON.stringify({
    command: "create",
    path: "/App.jsx",
    file_text: "x",
  });

  expect(await repair("file_manager", args)).toMatchObject({
    toolName: "str_replace_editor",
    toolCallId: "1",
    args,
  });
});

test("leaves calls it can't repair alone", async () => {
  expect(await repair("file_manager", '{"command":"copy"}')).toBeNull();
  expect(await repair("file_manager", "not json")).toBeNull();
  expect(await repair("str_replace_editor", '{"command":"create"}')).toBeNull();
});
