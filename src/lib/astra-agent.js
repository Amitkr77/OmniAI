// src/lib/astra-agent.js
import { ChatOpenAI } from "@langchain/openai";
import { ChatGoogleGenerativeAI } from "@langchain/google-genai";
import { ChatGroq } from "@langchain/groq";
import { OpenAI } from "openai";
import { Resend } from "resend";
import Firecrawl from '@mendable/firecrawl-js';
import { createReactAgent } from "@langchain/langgraph/prebuilt";
import { MemorySaver } from "@langchain/langgraph";
import { ToolMessage, AIMessage, HumanMessage } from "@langchain/core/messages"; // Add ToolMessage
import { DynamicTool } from "@langchain/core/tools"; // New import for proper schema

// Initialize clients (unchanged)
const firecrawl = new Firecrawl({ apiKey: process.env.FIRECRAWL_API_KEY });
const resend = new Resend(process.env.RESEND_API_KEY);
const openai = new OpenAI({ apiKey: process.env.OPENAI_API_KEY });

// Updated Tools with DynamicTool (adds type: 'function' schema automatically)
const webBrowseTool = new DynamicTool({
  name: "web_browse",
  description: "Browse any website URL and return clean markdown content from the main page. Input should be a JSON object with 'url' key.",
  schema: {  // Explicit schema for better inference
    type: "object",
    properties: { url: { type: "string", description: "The URL to browse" } },
    required: ["url"],
  },
  func: async (input) => {  // Use 'func' instead of 'invoke' for DynamicTool
    try {
      const { url } = typeof input === 'string' ? JSON.parse(input) : input; // Handle stringified input
      const result = await firecrawl.crawlUrl(url, {
        pageOptions: { onlyMainContent: true },
      });
      const content = result.markdown || result.content || "No readable content found.";
      return new ToolMessage({  // Wrap in ToolMessage for agent feedback
        content: content.slice(0, 15000),
        tool_call_id: input.tool_call_id || 'web_browse_call',
      });
    } catch (error) {
      return new ToolMessage({
        content: `Error browsing ${input.url || 'URL'}: ${error.message}`,
        tool_call_id: input.tool_call_id || 'web_browse_call',
      });
    }
  },
});

const imageGenTool = new DynamicTool({
  name: "image_generate",
  description: "Generate an image from a text prompt using DALL·E 3. Input: JSON with 'prompt' key.",
  schema: {
    type: "object",
    properties: { prompt: { type: "string", description: "Text prompt for image" } },
    required: ["prompt"],
  },
  func: async (input) => {
    try {
      const { prompt } = typeof input === 'string' ? JSON.parse(input) : input;
      const response = await openai.images.generate({
        model: "dall-e-3",
        prompt,
        n: 1,
        size: "1024x1024",
        quality: "hd",  // Better quality
        response_format: "url",
      });
      const url = response.data[0].url;
      return new ToolMessage({
        content: `Generated image URL: ${url}`,
        tool_call_id: input.tool_call_id || 'image_gen_call',
      });
    } catch (error) {
      return new ToolMessage({
        content: `Image generation failed: ${error.message}`,
        tool_call_id: input.tool_call_id || 'image_gen_call',
      });
    }
  },
});

const sendEmailTool = new DynamicTool({
  name: "send_email",
  description: "Send an email to any recipient with subject and body. Input: JSON with 'to', 'subject', 'body' keys.",
  schema: {
    type: "object",
    properties: {
      to: { type: "string", description: "Recipient email" },
      subject: { type: "string", description: "Email subject" },
      body: { type: "string", description: "Email body" },
    },
    required: ["to", "subject", "body"],
  },
  func: async (input) => {
    try {
      const { to, subject, body } = typeof input === 'string' ? JSON.parse(input) : input;
      await resend.emails.send({
        from: "AstraAI <hello@yourdomain.com>",  // Update to your verified sender
        to,
        subject,
        text: body,
      });
      return new ToolMessage({
        content: `Email successfully sent to ${to}`,
        tool_call_id: input.tool_call_id || 'email_call',
      });
    } catch (error) {
      return new ToolMessage({
        content: `Failed to send email: ${error.message}`,
        tool_call_id: input.tool_call_id || 'email_call',
      });
    }
  },
});

// Rest of your code unchanged...
export async function createAstraAgent(modelName = "gpt-4o-mini") {
  // Model selection (unchanged)
  let model;
  if (modelName.includes("gemini")) {
    model = new ChatGoogleGenerativeAI({
      model: modelName.includes("flash") ? "gemini-1.5-flash" : "gemini-1.5-pro",
      temperature: 0.7,
      apiKey: process.env.GOOGLE_GENERATIVE_AI_API_KEY,
    });
  } else if (modelName.includes("grok") || modelName.includes("mixtral")) {
    model = new ChatGroq({
      model: modelName.includes("grok") ? "llama-3.1-70b-versatile" : modelName,
      temperature: 0.7,
      apiKey: process.env.GROQ_API_KEY,
    });
  } else {
    model = new ChatOpenAI({
      model: modelName,
      temperature: 0.7,
      apiKey: process.env.OPENAI_API_KEY,
    });
  }

  const tools = [webBrowseTool, imageGenTool, sendEmailTool];
  const checkpointer = new MemorySaver();

  const agent = createReactAgent({
    llm: model,
    tools,
    checkpointSaver: checkpointer,
  });

  return { agent, checkpointer };
}

// Optional: Update runAstraAgent to use ToolMessage (if using)
export async function runAstraAgent(agent, checkpointer, userMessage, config = {}) {
  const stream = await agent.stream(
    { messages: [new HumanMessage(userMessage)] },
    {
      ...config,
      streamMode: "values",
      checkpointSaver: checkpointer,
    }
  );

  const chunks = [];
  for await (const chunk of stream) {
    const lastMessage = chunk.messages[chunk.messages.length - 1];
    if (lastMessage) {
      chunks.push(lastMessage.content);
      if (lastMessage.tool_calls?.length > 0) {
        chunks.push("\nThinking and using tools...");
      } else if (lastMessage instanceof ToolMessage) {
        chunks.push(`\nTool result: ${lastMessage.content}`);
      }
    }
  }

  return chunks.join("");
}