const express = require("express");
const dotenv = require("dotenv");
const cors = require("cors");
const fs = require("fs");
const fetch = require("node-fetch");

dotenv.config();

const app = express();

app.use(cors({
  origin: "*",             
  methods: ["GET", "POST"], 
  allowedHeaders: ["Content-Type"] 
}));

app.use(express.json());

app.get("/api/courses", (req, res) => {
  try {
    const data = JSON.parse(fs.readFileSync("./courses_advanced.json", "utf8"));
    res.json(data);
  } catch (err) {
    console.error("Error loading courses:", err);
    res.status(500).json({ error: "Failed to load course data" });
  }
});

app.post("/api/gemini", async (req, res) => {
  const { prompt } = req.body;
  const apiKey = process.env.GEMINI_API_KEY;

  if (!apiKey) return res.status(500).json({ error: "Missing API key" });

  try {
    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-preview-05-20:generateContent?key=${apiKey}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }] }],
        }),
      }
    );

    const data = await response.json();
    res.json(data);
  } catch (error) {
    console.error("Gemini API error:", error);
    res.status(500).json({ error: "Failed to contact Gemini API" });
  }
});
app.post("/api/recommend", async (req, res) => {
  const { prompt } = req.body;
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return res.status(500).json({ error: "Missing API key" });

  try {
    const allCourses = JSON.parse(fs.readFileSync("./courses_advanced.json", "utf8"));

    // 🧠 Strict prompt for Gemini
    const aiPrompt = `
You are an expert course recommendation AI.

Return ONLY a valid JSON array (no text, markdown, or explanation).
Each element must have:
"id": number,
"name": string,
"type": string,
"avg_rating": number,
"reason": string.

User request: "${prompt}"
Available courses (JSON):
${JSON.stringify(allCourses.slice(0, 60))}
`;

    // 🔹 Call Gemini API
    const response = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash-preview-05-20:generateContent?key=${apiKey}`,
      {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          contents: [{ parts: [{ text: aiPrompt }] }]
        })
      }
    );

    if (!response.ok) {
      const errText = await response.text();
      console.error("Gemini API Error:", errText);
      return res.status(response.status).json({ error: "Gemini API error" });
    }

    // ✅ Extract model output safely
    const data = await response.json();
    const rawText = data?.candidates?.[0]?.content?.parts?.[0]?.text || "";
    console.log("🔍 Gemini raw output:\n", rawText);

    // ✅ Clean and parse JSON
    let courses = [];
    try {
      let cleanText = rawText
        .replace(/```json/gi, "")
        .replace(/```/g, "")
        .trim();

      const jsonMatch = cleanText.match(/\[[\s\S]*\]/);
      if (jsonMatch) {
        courses = JSON.parse(jsonMatch[0]);
      } else {
        console.warn("⚠️ No JSON array found in Gemini output");
      }
    } catch (err) {
      console.error("❌ Failed to parse Gemini JSON:", err);
    }

    // 🩹 Optional fallback (if parsing failed)
    if (!courses || courses.length === 0) {
      const lowerText = rawText.toLowerCase();
      const fallbackMatches = allCourses.filter(c =>
        lowerText.includes(c.name.toLowerCase())
      );
      courses = fallbackMatches.slice(0, 5).map(c => ({
        id: c.id,
        name: c.name,
        type: c.type,
        avg_rating: c.avg_rating,
        reason: "Matched by name from AI text"
      }));
    }

    res.json({ courses });
  } catch (error) {
    console.error("AI Recommendation Error:", error);
    res.status(500).json({ error: "Failed to generate recommendations" });
  }
});



const PORT = process.env.PORT || 5050;
app.listen(PORT, () => console.log(`✅ Server running on port ${PORT}`));
