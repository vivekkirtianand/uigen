# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

UIGen is a Next.js 15 (App Router) / React 19 app where users describe a React component in chat, Claude writes it into an in-memory file system, and the result renders in a live preview iframe.

## Commands

```bash
npm run setup      # install deps, generate Prisma client, run migrations (required before first run)
npm run dev        # dev server with Turbopack on http://localhost:3000
npm run build
npm run lint
npm test           # vitest in watch mode
npm run db:reset   # drops and recreates the SQLite dev database (destroys data)
```

Run tests once, a single file, or a single test:

```bash
npx vitest run
npx vitest run src/lib/__tests__/file-system.test.ts
npx vitest run src/lib/__tests__/file-system.test.ts -t "test name"
```

After editing `prisma/schema.prisma`, run `npx prisma migrate dev`. The Prisma client is generated into `src/generated/prisma` (gitignored); import it from `@/generated/prisma`, not `@prisma/client`.

## Environment

- `OLLAMA_API_KEY` (in `.env`) selects Ollama Cloud, called through `@ai-sdk/anthropic` because Ollama implements the Anthropic Messages API. `OLLAMA_MODEL` and `OLLAMA_BASE_URL` override the defaults; the model must support tool calling. It takes precedence over `ANTHROPIC_API_KEY`.
- `ANTHROPIC_API_KEY` is used when no Ollama key is set. With neither key, `getLanguageModel()` in `src/lib/provider.ts` returns `MockLanguageModel`, which emits a scripted sequence of tool calls producing canned counter/form/card components. The Claude model ID is hardcoded in the same function. AI SDK v4 predates current Claude models, so `route.ts` sets `temperature` and `maxTokens` explicitly and strips thinking blocks before saving; recheck these when changing the model.
- `JWT_SECRET` falls back to a hardcoded development value in `src/lib/auth.ts`.

## Architecture

### The virtual file system exists on both client and server

Generated files are never written to disk. `VirtualFileSystem` (`src/lib/file-system.ts`) is instantiated separately in the browser and in each chat request, and the two copies are kept in step by applying the same tool calls to both:

1. `ChatProvider` (`src/lib/contexts/chat-context.tsx`) posts messages plus the entire serialized file system to `/api/chat`.
2. `src/app/api/chat/route.ts` rebuilds a `VirtualFileSystem` from that payload and runs `streamText` with two tools, `str_replace_editor` and `file_manager` (`src/lib/tools/`), whose `execute` functions mutate the server copy.
3. As tool calls stream back, `onToolCall` invokes `handleToolCall` in `src/lib/contexts/file-system-context.tsx`, which replays each one against the browser copy.

Consequently, adding or changing a tool command requires updating both the server tool and `handleToolCall`. `MockLanguageModel` also hardcodes the tool names and argument shapes. `str_replace_editor` is a regular tool, not Anthropic's provider-defined text editor, because the installed `@ai-sdk/anthropic` v1 can't send the version current models require.

The browser `VirtualFileSystem` is a mutable object with a stable reference. React consumers re-render through the `refreshTrigger` counter, so mutate files through the `useFileSystem()` methods rather than directly on `fileSystem`.

For serialization, `serialize()` pairs with `deserializeFromNodes()`; `deserialize()` takes a different shape (path to content string).

### Preview pipeline

`PreviewFrame` calls `src/lib/transform/jsx-transformer.ts` whenever files change. Each JS/TS file is compiled in the browser with Babel standalone and turned into a blob URL, and an import map ties them together:

- Local files are registered under many specifier variants (with and without extension, leading slash, and the `@/` alias). Inside generated code, `@/` means the virtual root `/`, unlike in this repo, where it means `src/`.
- Relative imports are rewritten to the `@/` form, because blob modules can't resolve them.
- Third-party packages resolve to `https://esm.sh/<package>`, and Tailwind loads from its CDN, so previews need network access.
- Missing local imports get an empty placeholder component; syntax errors are rendered in the iframe instead of the app.

The entry point is `/App.jsx`, with fallbacks listed in `PreviewFrame`. The system prompt that instructs the model to follow these conventions is inline in `src/app/api/chat/route.ts`; keep it consistent with the transformer.

### Auth and persistence

- Auth is custom: bcrypt passwords and a 7-day JWT in an httpOnly `auth-token` cookie (`src/lib/auth.ts`), exposed through server actions in `src/actions/`. Those actions and the chat route's save step do their own `getSession()` checks and scope project queries by `userId`; the middleware only guards `/api/projects` and `/api/filesystem`, which do not currently exist as routes.
- `Project.messages` and `Project.data` are JSON strings in SQLite holding the chat history and the serialized file system. For signed-in users they are saved in the chat route's `onFinish`, so manual edits in the code editor are only persisted with the next chat message.
- Anonymous users have no project. Their work is kept in `sessionStorage` (`src/lib/anon-work-tracker.ts`) and converted into a project on sign-in or sign-up by `src/hooks/use-auth.ts`.
- `/` redirects signed-in users to their most recent project at `/[projectId]`, creating one if needed.

## Conventions

- UI primitives in `src/components/ui/` are shadcn/ui components, configured by `components.json`.
- Tests live in `__tests__/` folders beside the code they cover and run in jsdom with Testing Library.
