
import { GoogleGenAI } from "@google/genai";
import readlineSync from "readline-sync";
import { exec } from "child_process";
import { promisify } from "util";
import os from "os";
import dotenv from "dotenv";

dotenv.config();

const platform = os.platform();
const execAsync = promisify(exec);

// Gemini AI
const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
});

// TOOL
async function executeCommand(command) {
  try {
    const { stdout, stderr } = await execAsync(command, { timeout: 10000 });
    return stderr ? `Error: ${stderr}` : stdout;
  } catch (err) {
    return `Error: ${err.message}`;
  }
}

// TOOL DECLARATION (UNCHANGED)
const executeCommandDeclaration = {
  name: "executeCommand",
  description: `Executes a single terminal and shell command.
Current operating system is ${platform}. Use appropriate commands based on the operating system.

What is your job:
1. Analyse the user input and understand the requirements for the frontend of the website.
2. Give the commands one by one, step by step.
3. Use available tool executeCommand.

Now provide commands in the following order:
1. Create a folder.ex: mkDir "Calculator"
2. Create index.html. ex: touch Calculator/index.html 
3. Create style.css.
4. Create script.js.

You have to provide terminal or shell commands to create the frontend of the website based on the user input.`,
  parameters: {
    type: "object",
    properties: {
      command: {
        type: "string",
        description: "The command to execute in terminal or shell.",
      },
    },
    required: ["command"],
  },
};

// TOOL MAP
const availableTools = { executeCommand };

// 🔥 ONLY STABILITY FLAGS (NEW ADDITION)
let isProcessing = false;
let lastCallTime = 0;

async function runAgent(userproblem) {
  try {

    // 🔥 FIX 1: request spacing control
    const now = Date.now();
    const diff = now - lastCallTime;

    if (diff < 3000) {
      await new Promise(r => setTimeout(r, 3000 - diff));
    }

    lastCallTime = Date.now();

    const response = await ai.models.generateContent({
      model: "gemini-1.0-flash",
      contents: [
        {
          role: "user",
          parts: [{ text: userproblem }],
        },
      ],
      config: {
        systemInstruction:
          "You are a website builder AI. Use tools when needed.",
        tools: [
          {
            functionDeclarations: [executeCommandDeclaration],
          },
        ],
      },
    });

    const parts = response?.candidates?.[0]?.content?.parts || [];

    for (const part of parts) {
      if (part.functionCall) {
        const { name, args } = part.functionCall;

        console.log("\n🔧 Tool:", name, args);

        const tool = availableTools[name];
        if (!tool) return;

        const result = await tool(args.command);

        console.log("\n📦 Output:\n", result);
        return;
      }

      if (part.text) {
        console.log("\n🤖 AI:", part.text);
      }
    }

  } catch (err) {

    // 🔥 FIX 2: proper 429 handling (NO loop spam)
    if (err.status === 429) {
      console.log("⏳ Rate limit hit... waiting 15 sec");

      await new Promise(r => setTimeout(r, 15000));

      return;
    }

    console.log("❌ Error:", err.message);
  }
}

// MAIN LOOP (NO CHANGE IN LOGIC, ONLY SAFETY)
async function main() {
  console.log("🤖 i am cursor: lets create a website");

  while (true) {

    if (isProcessing) continue;

    const userproblem = readlineSync.question("<-- ask anything --> ");

    isProcessing = true;

    await runAgent(userproblem);

    isProcessing = false;

    await new Promise(r => setTimeout(r, 4000)); // safe delay
  }
}

main();



  // remember  that it can show 429 error if you send too many requests in a short time. If that happens, just wait for 15 seconds and try again. The agent will automatically handle it without crashing.
