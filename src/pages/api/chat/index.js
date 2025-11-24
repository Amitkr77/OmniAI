// pages/api/chat.js
import { createAstraAgent } from "@/lib/astra-agent";
import { AIMessage, HumanMessage } from "@langchain/core/messages";

export default async function handler(req, res) {
  // Method check
  if (req.method !== 'POST') {
    return res.status(405).json({ error: 'Method not allowed' });
  }

  // Body parsing for Pages Router (no req.json()!)
  let body;
  try {
    if (!req.body) {
      return res.status(400).json({ error: 'No body provided' });
    }
    body = typeof req.body === 'string' ? JSON.parse(req.body) : req.body;
  } catch (error) {
    console.error('JSON parse error:', error);
    return res.status(400).json({ error: 'Invalid JSON in request body' });
  }

  const { messages, model = "gpt-4o-mini", threadId = "default" } = body;
  if (!messages || !Array.isArray(messages)) {
    return res.status(400).json({ error: 'Missing or invalid messages array' });
  }

  console.log('API received body:', { model, threadId, messageCount: messages.length }); // Debug: Check terminal

  // Format messages for LangChain
  const formattedMessages = messages.map((msg) => {
    if (msg.role === 'user') return new HumanMessage(msg.content);
    if (msg.role === 'assistant') return new AIMessage(msg.content);
    throw new Error(`Unsupported message role: ${msg.role}`);
  });

  // Create agent
  let agent, checkpointer;
  try {
    const result = await createAstraAgent(model);
    agent = result.agent;
    checkpointer = result.checkpointer;
  } catch (error) {
    console.error('Agent init error:', error);
    return res.status(500).json({ error: 'Failed to create agent (check API keys)' });
  }

  // Stream agent response
  const streamConfig = {
    configurable: { thread_id: threadId },
    streamMode: "values",
    checkpointSaver: checkpointer,
  };

  const stream = await agent.stream({ messages: formattedMessages }, streamConfig);

  // Set streaming headers
  res.writeHead(200, {
    'Content-Type': 'text/plain; charset=utf-8',
    'Cache-Control': 'no-cache',
    'Connection': 'keep-alive',
    'Transfer-Encoding': 'chunked',
  });

  // Stream chunks
  try {
    for await (const chunk of stream) {
      const lastMsg = chunk.messages[chunk.messages.length - 1];
      if (lastMsg instanceof AIMessage) {
        let content = lastMsg.content || '';
        if (lastMsg.tool_calls && lastMsg.tool_calls.length > 0) {
          content += `\n\n🔧 [Tools in use: ${lastMsg.tool_calls.map((tc) => tc.name).join(', ')}]`;
        }
        if (content) {
          res.write(content);
        }
      }
    }
  } catch (error) {
    console.error('Stream error:', error);
    res.write(`\n\n❌ Error during response: ${error.message}`);
  }

  res.end();
}