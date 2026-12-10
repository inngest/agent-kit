import { FlooClient, Sandbox } from "floo-sandbox";
import { AgentResult, NetworkRun } from "@inngest/agent-kit";
import type { TextMessage } from "@inngest/agent-kit";

export function extractTextMessageContent(
  result: AgentResult | undefined
): string {
  const textMessage = result?.output.find(
    (msg) => msg.type === "text"
  ) as TextMessage;
  if (!textMessage || !textMessage.content) return "";
  if (typeof textMessage.content === "string") return textMessage.content;
  if (Array.isArray(textMessage.content)) {
    return textMessage.content.map((c) => c.text).join("");
  }
  return "";
}

export async function createSandbox(network?: NetworkRun<Record<string, any>>) {
  // FLOO_KEY is this example's name for the Floo API key; the SDK also
  // reads FLOO_API_KEY (and FLOO_ORG_ID) from the environment itself.
  const floo = new FlooClient({
    apiKey: process.env.FLOO_KEY ?? process.env.FLOO_API_KEY,
  });
  const app = await floo.apps.fromName("coding-agent", {
    createIfMissing: true,
  });
  const image = floo.images.fromRegistry("node:22-slim");
  let sandbox: Sandbox;
  try {
    sandbox = await floo.sandboxes.create(app, image, {
      timeoutMs: 10 * 60_000,
    });
  } catch (error) {
    throw new Error(`Failed to create Floo sandbox: ${error}`);
  }
  if (network) network.state.data.sandbox = sandbox;
  return sandbox;
}

export async function getSandbox(network?: NetworkRun<Record<string, any>>) {
  let sandbox = network?.state.data.sandbox as Sandbox;
  if (!sandbox) sandbox = await createSandbox(network);
  return sandbox;
}

export const logDebug = (message: string) => {
  const enableDebugLogs = false;
  if (enableDebugLogs) console.log(message);
};
