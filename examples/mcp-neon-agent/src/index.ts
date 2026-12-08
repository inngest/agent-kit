/* eslint-disable */
import "dotenv/config";
import {
  anthropic,
  createAgent,
  createNetwork,
  createTool,
} from "@inngest/agent-kit";
import { createServer } from "@inngest/agent-kit/server";
import { z } from "zod";

const neonApiKey = process.env.NEON_API_KEY;
if (!neonApiKey) {
  throw new Error("Set NEON_API_KEY before starting the Neon example.");
}

const neonAgent = createAgent({
  name: "neon-agent",
  system: `You are a helpful assistant that help manage a Neon account.
  IMPORTANT: Call the 'done' tool when the question is answered.
  `,
  tools: [
    createTool({
      name: "done",
      description: "Call this tool when you are finished with the task.",
      parameters: z.object({
        answer: z.string().describe("Answer to the user's question.")
      }),
      handler: async ({ answer }, { network }) => {
        network?.state.kv.set("answer", answer);
      }
    })
  ],
  mcpServers: [
    {
      name: "neon",
      transport: {
        type: "streamable-http",
        url: "https://mcp.neon.tech/mcp",
        requestInit: {
          headers: { Authorization: `Bearer ${neonApiKey}` },
        },
      }
    }
  ],
  lifecycle: {
    onStart({ agent, prompt, history }) {
      // AgentKit 0.13.2 discovers MCP parameters as Zod 3 schemas.
      for (const tool of agent.tools.values()) {
        const inputSchema = tool.mcp?.tool.inputSchema;
        if (inputSchema && !(tool.parameters instanceof z.ZodType)) {
          tool.parameters = z.fromJSONSchema(
            inputSchema as Parameters<typeof z.fromJSONSchema>[0]
          );
        }
      }
      return { prompt, history: history ?? [], stop: false };
    },
  },
})



const neonAgentNetwork = createNetwork({
  name: "neon-agent",
  agents: [neonAgent],
  defaultModel: anthropic({
    model: "claude-sonnet-5-5",
    defaultParameters: {
      max_tokens: 1000,
    },
  }),
  defaultRouter: ({ network }) => {
    if (!network?.state.kv.get("answer")) {
      return neonAgent;
    }
    return;
  }
});

// Create and start the server
const server = createServer({
  networks: [neonAgentNetwork]
});

server.listen(3010, () =>
  console.log("Support Agent demo server is running on port 3010")
);
