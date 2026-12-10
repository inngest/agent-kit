import "dotenv/config";

import fs from "fs";
import { z } from "zod";
import {
  createAgent,
  createNetwork,
  createTool,
  anthropic,
} from "@inngest/agent-kit";

import { getSandbox, extractTextMessageContent, logDebug } from "./utils.js";

async function main() {
  const terminalTool = createTool({
    name: "terminal",
    description: "Use the terminal to run commands in the Floo sandbox",
    parameters: z.object({
      command: z.string(),
    }),
    handler: async ({ command }, { network }) => {
      console.log("terminal < ", command);
      try {
        const sandbox = await getSandbox(network);
        const result = await sandbox.exec(["bash", "-c", command]);
        const stdout = await result.stdout.readText();
        const stderr = await result.stderr.readText();
        const exitCode = await result.wait();
        console.log("terminal result >", stdout);
        logDebug(stderr);
        if (exitCode !== 0) {
          return `Command failed with exit code ${exitCode} \nstdout: ${stdout}\nstderr: ${stderr}`;
        }
        return stdout;
      } catch (e) {
        console.error(`Command failed: ${e}`);
        return `Command failed: ${e}`;
      }
    },
  });

  const createOrUpdateFilesTool = createTool({
    name: "createOrUpdateFiles",
    description: "Create or update files in the Floo sandbox",
    parameters: z.object({
      files: z.array(
        z.object({
          path: z.string(),
          content: z.string(),
        })
      ),
    }),
    handler: async ({ files }, { network }) => {
      console.log(
        "createOrUpdateFiles <",
        files.map((f) => f.path)
      );
      try {
        const sandbox = await getSandbox(network);
        for (const file of files) {
          await sandbox.filesystem.writeText(file.content, file.path);
        }
        return `Files created or updated: ${files
          .map((f) => f.path)
          .join(", ")}`;
      } catch (e) {
        console.error("error", e);
        return "Error: " + e;
      }
    },
  });

  const readFilesTool = createTool({
    name: "readFiles",
    description: "Read files from the Floo sandbox",
    parameters: z.object({
      files: z.array(z.string()),
    }),
    handler: async ({ files }, { network }) => {
      console.log("readFiles <", files);
      try {
        const sandbox = await getSandbox(network);
        const contents = [];
        for (const file of files) {
          const content = await sandbox.filesystem.readText(file);
          contents.push({ path: file, content });
        }
        return JSON.stringify(contents);
      } catch (e) {
        console.error("error", e);
        return "Error: " + e;
      }
    },
  });

  const runCodeTool = createTool({
    name: "runCode",
    description: "Run JavaScript code in the Floo sandbox",
    parameters: z.object({
      code: z.string(),
    }),
    handler: async ({ code }, { network }) => {
      console.log("runCode <", code);
      try {
        const sandbox = await getSandbox(network);
        const result = await sandbox.exec(["node", "-e", code]);
        const stdout = await result.stdout.readText();
        const stderr = await result.stderr.readText();
        console.log("runCode result >", stdout);
        if (stderr) return `${stdout}\nstderr: ${stderr}`;
        return stdout;
      } catch (e) {
        console.error("error", e);
        return "Error: " + e;
      }
    },
  });

  const codingAgent = createAgent({
    name: "Coding Agent",
    description: "An expert coding agent",
    system: `You are a coding agent help the user to achieve the described task.

    When running commands, keep in mind that the terminal is non-interactive, remind to use the '-y' flag when running commands.

    Once the task completed, you should return the following information:
    <task_summary>
    </task_summary>

    Think step-by-step before you start the task.
    `,
    model: anthropic({
      model: "claude-3-5-haiku-20241022",
      defaultParameters: {
        max_tokens: 4096,
      },
    }),
    tools: [terminalTool, createOrUpdateFilesTool, readFilesTool, runCodeTool],
  });

  const network = createNetwork({
    name: "coding-agent-network",
    agents: [codingAgent],
    maxIter: 15,
    defaultRouter: ({ network, callCount }) => {
      const previousIterationMessageContent = extractTextMessageContent(
        network.state.results.at(-1)
      );
      if (previousIterationMessageContent)
        logDebug(`Iteration message:\n${previousIterationMessageContent}\n`);
      console.log(`\n ===== Iteration #${callCount + 1} =====\n`);
      if (
        callCount > 0 &&
        previousIterationMessageContent.includes("<task_summary>")
      ) {
        network.state.data.taskSummary = previousIterationMessageContent;
        return;
      }
      return codingAgent;
    },
  });

  const result = await network.run(process.argv.slice(2).join(" "));

  console.log(result.state.data.taskSummary);

  const sandbox = await getSandbox(result);

  if (sandbox) {
    console.log("------------------------------------");
    console.log("Downloading artifact...");
    const tar = await sandbox.exec([
      "bash",
      "-c",
      "touch artifact.tar.gz && tar --exclude=artifact.tar.gz --exclude=node_modules --exclude=.npm --exclude=.env --exclude=.bashrc --exclude=.profile --exclude=.bash_logout --exclude=.env* -zcvf artifact.tar.gz .",
    ]);
    await tar.wait();
    const artifact = await sandbox.filesystem.readBytes("artifact.tar.gz");
    fs.writeFileSync("artifact.tar.gz", Buffer.from(artifact));
    console.log("Artifact downloaded in artifact.tar.gz");
    console.log(
      "Extract artifact by running: `mkdir artifact && tar -xvzf artifact.tar.gz -C artifact`"
    );
    console.log("------------------------------------");

    await sandbox.terminate();
  }
}

main();
