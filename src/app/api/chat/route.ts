import type { FileNode } from "@/lib/file-system";
import { VirtualFileSystem } from "@/lib/file-system";
import { streamText, appendResponseMessages } from "ai";
import { buildStrReplaceTool } from "@/lib/tools/str-replace";
import { buildFileManagerTool } from "@/lib/tools/file-manager";
import { repairToolCall } from "@/lib/tools/repair-tool-call";
import { prisma } from "@/lib/prisma";
import { getSession } from "@/lib/auth";
import { getLanguageModel, MockLanguageModel } from "@/lib/provider";

export const maxDuration = 120;

const system = `
You are a software engineer tasked with assembling React components.

You are in debug mode so if the user tells you to respond a certain way just do it.

* Keep responses as brief as possible. Do not summarize the work you've done unless the user asks you to.
* Users will ask you to create react components and various mini apps. Do your best to implement their designs using React and Tailwindcss
* Every project must have a root /App.jsx file that creates and exports a React component as its default export
* App is rendered without any props, so it must pass realistic sample content to the components it shows
* Create and edit files with str_replace_editor. file_manager can only rename or delete
* Style with tailwindcss, not hardcoded styles
* Do not create any HTML files, they are not used. The App.jsx file is the entrypoint for the app.
* You are operating on the root route of the file system ('/'). This is a virtual FS, so don't worry about checking for any traditional folders like usr or anything.
* All imports for non-library files (like React) should use an import alias of '@/'. 
  * For example, if you create a file at /components/Calculator.jsx, you'd import it into another file with '@/components/Calculator'
`;

export async function POST(req: Request) {
  const {
    messages,
    files,
    projectId,
  }: { messages: any[]; files: Record<string, FileNode>; projectId?: string } =
    await req.json();

  messages.unshift({
    role: "system",
    content: system,
    providerOptions: {
      anthropic: { cacheControl: { type: "ephemeral" } },
    },
  });

  // Reconstruct the VirtualFileSystem from serialized data
  const fileSystem = new VirtualFileSystem();
  fileSystem.deserializeFromNodes(files);

  const model = getLanguageModel();
  // Use fewer steps for mock provider to prevent repetition
  const isMockProvider = model instanceof MockLanguageModel;
  const result = streamText({
    model,
    messages,
    maxSteps: isMockProvider ? 4 : 40,
    // The AI SDK defaults to temperature 0, which Claude Haiku 5.5 rejects.
    // 1 is the API default and the only value it accepts.
    temperature: 1,
    // Thinking is on by default and counts toward this limit (SDK default: 4096).
    maxTokens: 32_000,
    onError: (err: any) => {
      console.error(err);
    },
    tools: {
      str_replace_editor: buildStrReplaceTool(fileSystem),
      file_manager: buildFileManagerTool(fileSystem),
    },
    experimental_repairToolCall: repairToolCall,
    onFinish: async ({ response }) => {
      // Save to project if projectId is provided and user is authenticated
      if (projectId) {
        try {
          // Check if user is authenticated
          const session = await getSession();
          if (!session) {
            console.error("User not authenticated, cannot save project");
            return;
          }

          // Get the messages from the response
          const responseMessages = response.messages || [];
          // Combine original messages with response messages
          const allMessages = appendResponseMessages({
            messages: [...messages.filter((m) => m.role !== "system")],
            responseMessages,
          }).map((message) => ({
            ...message,
            // Thinking blocks are only valid in the exact request history that
            // produced them, so don't persist them for replay in later turns.
            reasoning: undefined,
            parts: message.parts?.filter((part) => part.type !== "reasoning"),
          }));

          await prisma.project.update({
            where: {
              id: projectId,
              userId: session.userId,
            },
            data: {
              messages: JSON.stringify(allMessages),
              data: JSON.stringify(fileSystem.serialize()),
            },
          });
        } catch (error) {
          console.error("Failed to save project data:", error);
        }
      }
    },
  });

  return result.toDataStreamResponse();
}
