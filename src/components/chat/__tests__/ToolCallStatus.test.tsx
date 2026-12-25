import { test, expect, afterEach } from "vitest";
import { render, screen, cleanup } from "@testing-library/react";
import type { ToolInvocation } from "ai";
import { ToolCallStatus, getToolCallMessage } from "../ToolCallStatus";

afterEach(() => {
  cleanup();
});

const pending = (toolName: string, args: any): ToolInvocation => ({
  toolCallId: "call-1",
  toolName,
  args,
  state: "call",
});

const finished = (
  toolName: string,
  args: any,
  result: any = "OK"
): ToolInvocation => ({
  toolCallId: "call-1",
  toolName,
  args,
  state: "result",
  result,
});

const card = "/components/Card.jsx";

test.each([
  ["str_replace_editor", { command: "create", path: card }, "Creating Card.jsx", "Created Card.jsx"],
  ["str_replace_editor", { command: "str_replace", path: card }, "Editing Card.jsx", "Edited Card.jsx"],
  ["str_replace_editor", { command: "insert", path: card }, "Editing Card.jsx", "Edited Card.jsx"],
  ["str_replace_editor", { command: "view", path: card }, "Reading Card.jsx", "Read Card.jsx"],
  ["str_replace_editor", { command: "view", path: "/" }, "Reading project files", "Read project files"],
  ["file_manager", { command: "delete", path: card }, "Deleting Card.jsx", "Deleted Card.jsx"],
  [
    "file_manager",
    { command: "rename", path: card, new_path: "/components/Tile.jsx" },
    "Renaming Card.jsx to Tile.jsx",
    "Renamed Card.jsx to Tile.jsx",
  ],
  [
    "file_manager",
    { command: "rename", path: card, new_path: "/ui/Card.jsx" },
    "Moving Card.jsx to /ui/Card.jsx",
    "Moved Card.jsx to /ui/Card.jsx",
  ],
])("describes %s %o", (toolName, args, whilePending, whenFinished) => {
  expect(getToolCallMessage(pending(toolName, args))).toBe(whilePending);
  expect(getToolCallMessage(finished(toolName, args))).toBe(whenFinished);
});

test.each([
  ["str_replace_editor", { command: "create", path: card }, `Error: File already exists: ${card}`, "Couldn't create Card.jsx"],
  ["str_replace_editor", { command: "view", path: card }, `File not found: ${card}`, "Couldn't read Card.jsx"],
  ["file_manager", { command: "delete", path: card }, { success: false, error: "Failed" }, "Couldn't delete Card.jsx"],
])("describes a failed %s %o", (toolName, args, result, message) => {
  expect(getToolCallMessage(finished(toolName, args, result))).toBe(message);
});

test("does not mistake file contents mentioning an error for a failure", () => {
  const tool = finished(
    "str_replace_editor",
    { command: "view", path: card },
    "1\tError: shown to the user"
  );
  expect(getToolCallMessage(tool)).toBe("Read Card.jsx");
});

test("falls back to a generic message when args are missing or incomplete", () => {
  for (const args of [undefined, {}, { command: "create" }]) {
    expect(getToolCallMessage(pending("str_replace_editor", args))).toBe(
      "Working on project files"
    );
  }
});

test("falls back to a readable name for unknown tools", () => {
  expect(getToolCallMessage(pending("search_docs", {}))).toBe(
    "Working on search docs"
  );
});

test("shows a spinner while the call is running", () => {
  const { container } = render(
    <ToolCallStatus
      toolInvocation={pending("str_replace_editor", { command: "create", path: card })}
    />
  );

  expect(screen.getByText("Creating Card.jsx")).toBeDefined();
  expect(container.querySelector(".animate-spin")).not.toBeNull();
  expect(container.querySelector(".rounded-full")).toBeNull();
});

test("shows a green dot and the full path as a tooltip on success", () => {
  const { container } = render(
    <ToolCallStatus
      toolInvocation={finished("str_replace_editor", { command: "create", path: card })}
    />
  );

  expect(screen.getByText("Created Card.jsx")).toBeDefined();
  expect(screen.getByTitle(card)).toBeDefined();
  expect(container.querySelector(".bg-emerald-500")).not.toBeNull();
  expect(container.querySelector(".animate-spin")).toBeNull();
});

test("shows a red dot on failure", () => {
  const { container } = render(
    <ToolCallStatus
      toolInvocation={finished(
        "str_replace_editor",
        { command: "str_replace", path: card },
        'Error: String not found in file: "x"'
      )}
    />
  );

  expect(screen.getByText("Couldn't edit Card.jsx")).toBeDefined();
  expect(container.querySelector(".bg-red-500")).not.toBeNull();
  expect(container.querySelector(".bg-emerald-500")).toBeNull();
});
