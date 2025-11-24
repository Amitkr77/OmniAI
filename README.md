# OmniAI - Next.js AI Agent with LangChain

[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](https://opensource.org/licenses/MIT)
[![Next.js](https://img.shields.io/badge/Next.js-13%2B-black.svg?logo=next.js)](https://nextjs.org/)
[![LangChain](https://img.shields.io/badge/LangChain-JS-blue.svg?logo=langchain)](https://js.langchain.com/)

AstraAI is a full-stack AI agent built with Next.js and LangChain. It features a ReAct-style agent powered by LangGraph, supporting multiple LLMs (OpenAI, Groq, Google Gemini), and custom tools for web browsing (Firecrawl), image generation (DALL·E), and email sending (Resend). The agent maintains conversation memory via checkpoints and streams responses in real-time.

Perfect for building interactive chatbots, research assistants, or multi-tool AI apps. Deployable to Vercel with ease.

## 🚀 Features

- **Multi-LLM Support**: Switch between GPT-4o-mini, Grok (via Groq), Gemini—fallback on rate limits.
- **Tools Integration**:
  - Web browsing: Scrape and summarize sites.
  - Image generation: Create visuals from prompts.
  - Email sending: Automate outreach.
- **Memory & Streaming**: Persistent threads with real-time UI updates.
- **Pages Router**: Simple API setup (easy migration to App Router).
- **Frontend**: Basic React chat UI with markdown rendering.
- **Error Handling**: Graceful fallbacks for quotas, invalid inputs.

## 📋 Prerequisites

- Node.js 18+.
- API Keys: See `.env` setup below.
- Familiarity with Next.js and npm/yarn.

## 🛠️ Installation

1. **Clone & Install**:
   ```bash
   git clone https://github.com/Amitkr77/OmniAI.git
   cd OmniAI  
   npm install
   ```

2. **Environment Setup**:
   Create `.env` (add to `.gitignore`):
   ```
   # OpenAI (default LLM + DALL·E)
   OPENAI_API_KEY=sk-...

   # Groq (Grok/Mixtral fallback)
   GROQ_API_KEY=gsk-...

   # Google Gemini
   GOOGLE_GENERATIVE_AI_API_KEY=AIza...

   # Firecrawl (web scraping)
   FIRECRAWL_API_KEY=fc-...

   # Resend (emails)
   RESEND_API_KEY=re_...
   ```
   - Get keys:
     - OpenAI: [platform.openai.com/api-keys](https://platform.openai.com/api-keys)
     - Groq: [console.groq.com/keys](https://console.groq.com/keys)
     - Gemini: [aistudio.google.com/app/apikey](https://aistudio.google.com/app/apikey)
     - Firecrawl: [firecrawl.dev](https://firecrawl.dev)
     - Resend: [resend.com](https://resend.com) (verify a sender domain).

3. **Run Development Server**:
   ```bash
   npm run dev
   ```
   - Visit [http://localhost:3000/chat](http://localhost:3000/) for the UI.
   - Test API: `curl -X POST http://localhost:3000/api/chat -H "Content-Type: application/json" -d '{"messages":[{"role":"user","content":"Hello!"}],"model":"grok-beta"}'`

## 🏗️ Project Structure

```
omni-ai/
├── pages/
│   ├── api/
│   │   └── chat.js          # Streaming API handler
│   └── chat.js              # Chat UI page
├── lib/
│   └── astra-agent.js       # Agent + tools setup
├── .env                     # Secrets
├── next.config.js           # (Optional: Path aliases)
└── package.json
```

### Key Files Explained

- **`lib/astra-agent.js`**: Core agent logic. Defines tools with `DynamicTool`, selects LLMs, and creates LangGraph ReAct agent.
- **`pages/api/chat.js`**: Handles POST requests, formats messages, streams responses (deltas only to avoid duplicates).
- **`App/page.js`**: Client-side chat component with streaming fetch, ReactMarkdown for formatted output.

## 🔧 Usage

### API Endpoints

- **POST `/api/chat`**:
  ```json
  {
    "messages": [
      { "role": "user", "content": "Generate an image of a cat." }
    ],
    "model": "gpt-4o-mini",  // Or "grok-beta", "gemini-flash"
    "threadId": "unique-thread-1"  // For memory persistence
  }
  ```
  - Response: Streamed plain text (markdown-compatible). Handles tools inline (e.g., "🔧 [Tools: image_generate]").

### UI Interaction

- Type a message → Hit Send/Enter.
- Supports multi-turn chats (memory via `threadId`).
- Tools auto-trigger (e.g., "Browse example.com" → Summarizes content).
- Images: Response includes URLs—embed in UI with `<img>`.

### Adding Tools

Extend in `astra-agent.js`:
```javascript
const newTool = new DynamicTool({
  name: "search",
  description: "Web search...",
  schema: { type: "object", properties: { query: { type: "string" } }, required: ["query"] },
  func: async (input) => { /* Implement */ return new ToolMessage({ content: "Result..." }); }
});
const tools = [webBrowseTool, imageGenTool, sendEmailTool, newTool];
```

## 🧪 Testing

- **Unit Tests**: Add Jest (`npm i -D jest`): Test tools individually.
- **E2E**: Use Playwright for UI flows.
- **Edge Cases**:
  - Rate limits: Fallbacks to Groq.
  - Invalid inputs: Returns ToolMessage errors.
  - Long responses: Truncated at 15k chars (web tool).

Example Tests:
```bash
# Tool test
curl ... -d '{"messages":[{"role":"user","content":"Send email to test@example.com: Hi!"}],"model":"grok-beta"}'

# Image gen
curl ... -d '{"messages":[{"role":"user","content":"Image of a rocket"}],"model":"gpt-4o-mini"}'
```

## 🚀 Deployment

1. **Vercel** (Recommended):
   ```bash
   npm i -g vercel
   vercel --prod
   ```
   - Env vars: Set in Vercel dashboard.
   - Auto-deploys on push.

2. **Other**: Railway, Render—ensure Node 18+.

## 🔒 Security & Best Practices

- **Rate Limiting**: Add `next-rate-limit` middleware.
- **Validation**: Use Zod for API inputs.
- **Auth**: Integrate NextAuth for user sessions (tie `threadId` to user).
- **Costs**: Monitor OpenAI/Groq dashboards; use cheaper models for prod.
- **CORS**: Add headers if frontend separate.

## 🤝 Contributing

1. Fork & PR.
2. Run `npm run lint` (add ESLint if needed).
3. Tests: `npm test`.

## 📄 License

MIT License. See [LICENSE](LICENSE) for details.

## 🙏 Acknowledgments

- [LangChain.js](https://js.langchain.com/) for agent framework.
- [Next.js](https://nextjs.org/) for the stack.
- Providers: OpenAI, Groq, Google, Firecrawl, Resend.

---

*Built with ❤️ by Amit kumar. Questions? Open an issue! Last updated: November 2025.*