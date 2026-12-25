# UIGen

AI-powered React component generator with live preview.

## Prerequisites

- Node.js 18+
- npm

## Setup

1. **Optional** Edit `.env` and add your Anthropic API key:

```
ANTHROPIC_API_KEY=your-api-key-here
```

To use [Ollama Cloud](https://ollama.com/settings/keys) instead, set these. The Ollama key takes precedence if both are present, and the model must support tool calling:

```
OLLAMA_API_KEY=your-ollama-key-here
OLLAMA_MODEL=gpt-oss:120b
```

To run a model locally instead, install [Ollama](https://ollama.com/download), start it with `ollama serve`, and set `OLLAMA_API_KEY=ollama`, `OLLAMA_BASE_URL=http://localhost:11434/v1` and `OLLAMA_MODEL` to a model you have pulled. Use a context window of at least 8192 tokens.

The project will run without an API key. Rather than using a LLM to generate components, static code will be returned instead.

2. Install dependencies and initialize database

```bash
npm run setup
```

This command will:

- Install all dependencies
- Generate Prisma client
- Run database migrations

## Running the Application

### Development

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000)

## Usage

1. Sign up or continue as anonymous user
2. Describe the React component you want to create in the chat
3. View generated components in real-time preview
4. Switch to Code view to see and edit the generated files
5. Continue iterating with the AI to refine your components

## Features

- AI-powered component generation using Claude
- Live preview with hot reload
- Virtual file system (no files written to disk)
- Syntax highlighting and code editor
- Component persistence for registered users
- Export generated code

## Tech Stack

- Next.js 15 with App Router
- React 19
- TypeScript
- Tailwind CSS v4
- Prisma with SQLite
- Anthropic Claude AI
- Vercel AI SDK
