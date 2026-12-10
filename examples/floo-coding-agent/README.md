# Floo Coding Agent Example

This example demonstrates how to create an AI coding agent using AgentKit and Floo sandboxes. The agent can help users with coding tasks by executing commands in a sandboxed environment, providing a safe and controlled way to run code and terminal commands.

Floo runs isolated code-execution sandboxes through its API: a sandbox is a workspace of files plus a micro-VM that attaches only while a command runs, so reading and writing files needs no machine. Floo offers a 7-day free trial.

## Features

- 🤖 AI-powered coding assistant using Claude
- 🏗️ Sandboxed code execution environment using [Floo](https://getfloo.com)
- 🔧 Terminal command execution capabilities
- 🔄 Step-by-step task execution
- 📝 Detailed task summaries

## Prerequisites

Before running this example, you'll need:

- Node.js (v22.19 or higher, as required by the `floo-sandbox` SDK)
- npm package manager
- A [Floo API key](https://getfloo.com) (`FLOO_KEY`)
- An [Anthropic API key](https://console.anthropic.com/settings/keys)

## Setup

1. Install dependencies:

```bash
npm install
```

2. Configure environment variables:
   - Copy `.env.example` to `.env`
   - Add your API keys to the `.env` file:

```env
FLOO_KEY=your-floo-api-key
ANTHROPIC_API_KEY=your-anthropic-api-key
```

The example passes `FLOO_KEY` to the `floo-sandbox` SDK as its `apiKey`. The SDK also reads `FLOO_API_KEY` directly when no key is passed, and `FLOO_ORG_ID` when a personal key needs to name the org it acts in.

## Running the Example

To start the coding agent in development mode with hot reloading:

```bash
npm run start "Create a Next.js TodoList demo and its associated unit tests. Finally run the tests with coverage"
```

## How It Works

The example creates an AI coding agent using AgentKit's framework with the following components:

1. **Agent Configuration**: Uses a Claude model for natural language understanding and code generation.

2. **Tools**:

   - Terminal tool for executing commands in a sandboxed environment
   - File system operations
   - Code execution capabilities

3. **Sandbox Environment**: Utilizes Floo sandboxes (the `floo-sandbox` package on npm) to provide a safe environment for running code and commands. Files are read and written through `sandbox.filesystem` with no machine attached; `sandbox.exec(...)` boots a micro-VM for the command and lets it go once the command stops.

4. **Task Execution**:
   - The agent thinks through tasks step-by-step
   - Executes commands in the sandbox environment
   - Provides detailed summaries of completed tasks

## References

- [AgentKit](https://agentkit.inngest.com/)
- [Floo](https://getfloo.com)
- [Floo MCP docs](https://getfloo.com/docs/guides/mcp)
