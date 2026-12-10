# Search and Scrape Agent with AgentKit and Firecrawl

This Web Search Agent uses [Firecrawl](https://www.firecrawl.dev/?utm_source=agent-kit&utm_medium=integration) as AgentKit tools to search the web and read pages as Markdown.
For any question, the network combines reasoning with web search and page scraping to answer it.

## Overview

### Tools

The Web Search Agent provides two tools:

- `search_web`: Search the web with [Firecrawl Search](https://docs.firecrawl.dev/features/search?utm_source=agent-kit&utm_medium=integration) and get back the title, URL and description of each result
- `scrape_page`: Scrape a page with [Firecrawl Scrape](https://docs.firecrawl.dev/features/scrape?utm_source=agent-kit&utm_medium=integration) and get back its content as Markdown (truncated to 10,000 characters to keep the context small)

Both tools run inside `step.run()`, so each Firecrawl call shows up as its own step in the Inngest run and is not repeated when the function resumes.

## Prerequisites

- Node.js (v22.15 or later)
- An Inngest account
- A Firecrawl API key ([get one here](https://www.firecrawl.dev/app/api-keys?utm_source=agent-kit&utm_medium=integration))
- OpenAI API access

## Setup

1. Install dependencies:

```bash
npm install
```

2. Create a `.env` file with the following variables:

```env
OPENAI_API_KEY=your_openai_api_key
FIRECRAWL_API_KEY=your_firecrawl_api_key
INNGEST_DEV=1
```

3. Start the server:

```bash
npm start
```

The server will start on port 3010.

4. Start the Inngest Dev Server

```bash
npx inngest-cli@latest dev
```

The Inngest Dev Server will start at [http://127.0.0.1:8288/](http://127.0.0.1:8288/).

## Usage

Navigate to the Inngest Dev Server runs view: [http://127.0.0.1:8288/functions](http://127.0.0.1:8288/functions).

From there, trigger the `firecrawl-search-agent-workflow` function with your query:

```json
{
  "data": {
    "input": "When was Inngest founded?"
  }
}
```

The agent will:

1. Process your query through the agent network
2. Search the web with `search_web`
3. Scrape the most relevant pages with `scrape_page`
4. Return an answer based on what it found

## Configuration

You can customize the agent's behavior by modifying:

- `maxIter` in the search network (default: 15)
- The OpenAI model used (default: gpt-4o)
- The system prompts for both agents
- `MAX_MARKDOWN_CHARS`, the length limit for scraped pages (default: 10,000)
- The options passed to `firecrawl.search()` and `firecrawl.scrape()`

## Firecrawl Alexandria

The same `FIRECRAWL_API_KEY` also reaches [Firecrawl Alexandria](https://alexandria.firecrawl.dev/?utm_source=agent-kit&utm_medium=integration), for agents that need data providers such as company filings or research papers rather than web pages. Pass `sources: ["web", "alexandria"]` to the search call and the matching Firecrawl Alexandria tools come back in `results.tools` next to the web results:

```ts
const results = await firecrawl.search(query, {
  limit,
  sources: ["web", "alexandria"],
});
```

See the [Firecrawl Alexandria docs](https://docs.firecrawl.dev/features/alexandria?utm_source=agent-kit&utm_medium=integration) for how to run a tool once the agent has found it.

## Error Handling

The workflow handles errors in each tool:

- Failed searches and scrapes are returned to the agent as a message instead of throwing, so the agent can try another query or page
- Long pages are truncated before they reach the model

## License

MIT
