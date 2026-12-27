import express from "express";
import OpenAI from "openai";
import dotenv from "dotenv";
import path from "path";
import { fileURLToPath } from "url";

dotenv.config();
const app = express();
const __dirname = path.dirname(fileURLToPath(import.meta.url));
app.use(express.json({ limit: "1mb" }));
app.use(express.static(path.join(__dirname, "public")));

const client = process.env.OPENAI_API_KEY ? new OpenAI({ apiKey: process.env.OPENAI_API_KEY }) : null;
const model = process.env.OPENAI_MODEL || "gpt-6.1-sol";

app.get("/api/health", (_req, res) => res.json({ ok: true, aiReady: Boolean(client), model: client ? model : null }));
app.post("/api/chat", async (req, res) => {
  try {
    if (!client) return res.status(503).json({ error: "सर्वर पर OPENAI_API_KEY सेट नहीं है।" });
    const message = typeof req.body?.message === "string" ? req.body.message.trim() : "";
    if (!message) return res.status(400).json({ error: "खाली संदेश नहीं भेज सकते।" });
    if (message.length > 12000) return res.status(413).json({ error: "संदेश बहुत लंबा है।" });
    const history = Array.isArray(req.body.history) ? req.body.history.slice(-12) : [];
    const safeHistory = history.filter(x => x && ["user", "assistant"].includes(x.role) && typeof x.content === "string").map(x => ({ role: x.role, content: x.content.slice(0, 12000) }));
    const response = await client.responses.create({
      model,
      instructions: [
        "You are JARVIS Ai shivjanam, a helpful personal AI assistant.",
        "Reply naturally in Hindi when the user uses Hindi; otherwise match their language.",
        "Do not claim to have sent messages, made calls, edited external files, or controlled a device unless a connected tool completed that action.",
        "Ask for confirmation before external, irreversible, privacy-sensitive, financial, messaging, or calling actions.",
        "Be transparent about limitations. Never ask the user to paste API keys into chat."
      ].join(" "),
      input: [...safeHistory, { role: "user", content: message }]
    });
    res.json({ reply: response.output_text || "मुझे इस बार टेक्स्ट जवाब नहीं मिला।" });
  } catch (err) {
    console.error("OpenAI request failed:", err?.message || err);
    const status = err?.status && err.status >= 400 && err.status < 600 ? err.status : 500;
    res.status(status).json({ error: status === 401 ? "API key अमान्य है।" : status === 429 ? "API quota या rate limit की समस्या है।" : "AI अनुरोध पूरा नहीं हो सका। सर्वर लॉग जाँचें।" });
  }
});
const port = Number(process.env.PORT || 3000);
app.listen(port, "0.0.0.0", () => console.log(`JARVIS running on port ${port}`));