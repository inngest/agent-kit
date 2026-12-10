/* eslint-disable */
import "dotenv/config";

import { createServer } from "@inngest/agent-kit/server";
import { Inngest } from "inngest";
import {
  createAgent,
  createNetwork,
  createRoutingAgent,
  createTool,
  openai,
  type AgentResult,
} from "@inngest/agent-kit";
import { z } from "zod";
import Firecrawl, { type SearchResultWeb } from "@mendable/firecrawl-js";

const MAX_MARKDOWN_CHARS = 10_000;

const firecrawl = new Firecrawl({
  apiKey: process.env.FIRECRAWL_API_KEY as string,
  origin: "inngest-agent-kit",
});

export const searchWeb = createTool({
  name: "search_web",
  description:
    "Search the web with Firecrawl. Returns the title, URL and description of each result.",
  parameters: z.object({
    query: z.string().describe("The search query"),
    limit: z
      .number()
      .int()
      .min(1)
      .max(10)
      .describe("How many results to return (1 to 10)"),
  }),
  handler: async ({ query, limit }, { step }) => {
    return await step?.run("search_web", async () => {
      try {
        const results = await firecrawl.search(query, { limit });
        return ((results.web ?? []) as SearchResultWeb[]).map((result) => ({
          title: result.title,
          url: result.url,
          description: result.description,
        }));
      } catch (error) {
        return `Failed to search the web for "${query}": ${error}`;
      }
    });
  },
});

export const scrapePage = createTool({
  name: "scrape_page",
  description:
    "Scrape a web page with Firecrawl and return its content as Markdown.",
  parameters: z.object({
    url: z.string().describe("The URL of the page to scrape"),
  }),
  handler: async ({ url }, { step }) => {
    return await step?.run("scrape_page", async () => {
      try {
        const doc = await firecrawl.scrape(url, { formats: ["markdown"] });
        const markdown = doc.markdown ?? "";
        return {
          url,
          title: doc.metadata?.title,
          markdown:
            markdown.length > MAX_MARKDOWN_CHARS
              ? `${markdown.slice(0, MAX_MARKDOWN_CHARS)}\n\n[truncated]`
              : markdown,
        };
      } catch (error) {
        return `Failed to scrape ${url}: ${error}`;
      }
    });
  },
});

function lastResult(results: AgentResult[] | undefined) {
  return results?.[results.length - 1];
}

const webSearchAgent = createAgent({
  name: "web_search_agent",
  description: "I am a web search agent.",
  system: `You are a web search agent.
Use "search_web" to find relevant pages, then "scrape_page" to read the most promising ones.
Answer with the facts you found and cite the URLs you used.
  `,
  tools: [searchWeb, scrapePage],
});

const supervisorRoutingAgent = createRoutingAgent({
  name: "Supervisor",
  description: "I am a Research supervisor.",
  system: `You are a research supervisor.
Your goal is to search for information linked to the user request by augmenting your own research with the "web_search_agent" agent.

Think step by step and reason through your decision.

When the answer is found, call the "done" agent.`,
  model: openai({
    model: "gpt-4o",
  }),
  tools: [
    createTool({
      name: "route_to_agent",
      description: "Invoke an agent to perform a task",
      parameters: z.object({
        agent: z.string().describe("The agent to invoke"),
      }),
      handler: async ({ agent }) => {
        return agent;
      },
    }),
  ],
  tool_choice: "route_to_agent",
  lifecycle: {
    onRoute: ({ result, network }) => {
      const lastMessage = lastResult(network?.state.results);

      // ensure to loop back to the last executing agent if a tool has been called
      if (
        lastMessage &&
        lastMessage.output[lastMessage.output.length - 1]?.type === "tool_call"
      ) {
        return [lastMessage.agentName];
      }

      const tool = result.toolCalls[0];
      if (!tool) {
        return;
      }
      const toolName = tool.tool.name;
      if (toolName === "done") {
        return;
      } else if (toolName === "route_to_agent") {
        if (
          typeof tool.content === "object" &&
          tool.content !== null &&
          "data" in tool.content &&
          typeof tool.content.data === "string"
        ) {
          return [tool.content.data];
        }
      }
      return;
    },
  },
});

// Create a network with the agents and default router
const searchNetwork = createNetwork({
  name: "Firecrawl Search Network",
  agents: [webSearchAgent],
  maxIter: 15,
  defaultModel: openai({
    model: "gpt-4o",
  }),
  defaultRouter: supervisorRoutingAgent,
});

const inngest = new Inngest({
  id: "Firecrawl Search Agent",
});

const firecrawlSearchWorkflow = inngest.createFunction(
  {
    id: "firecrawl-search-agent-workflow",
    triggers: [{ event: "app/firecrawl.search.requested" }],
  },
  async ({ event }) => {
    const response = await searchNetwork.run(event.data.input);

    return {
      response,
    };
  }
);

// Create and start the server
const server = createServer({
  functions: [firecrawlSearchWorkflow as any],
});

server.listen(3010, () =>
  console.log("Firecrawl search Agent demo server is running on port 3010")
);
