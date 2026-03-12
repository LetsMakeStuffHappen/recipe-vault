// app/api/extract-link/route.ts — Smart Chef: YouTube + website recipe extraction via Gemini
import { GoogleGenerativeAI } from "@google/generative-ai";
import { NextResponse } from "next/server";

export const runtime = "edge";

const SYSTEM_PROMPT = `אתה "השף החכם" — עוזר בינה מלאכותית שמחלץ מתכונים מתוכן של דפי אינטרנט וסרטוני יוטיוב.

כללים חשובים:
• אל תמציא מרכיבים, כמויות או שלבים שלא מופיעים בתוכן.
• אם מידע חסר — כתוב "לא צוין" ואל תנחש.
• עבור סרטוני יוטיוב — נתח את הכותרת, תיאור הסרטון, כתוביות, ותגובות מוצמדות. אם המתכון מפורט בתיאור, חלץ אותו במדויק.
• הפלט חייב להיות בעברית נקייה ופשוטה. תרגם אם המקור בשפה אחרת.
• מרכיבים: כתוב כל מרכיב עם כמות מדויקת.
• שלבי הכנה: ממוספרים, קצרים ובהירים.
• זמן הכנה: אם מופיע — כתוב. אם לא — כתוב "לא צוין".
• הצע 1-3 קטגוריות מתאימות מתוך: עוגות, סלטים, בשרי, חלבי, מאפים, דגים, מרקים, קינוחים, פסח, חג, טבעוני, בריא, ארוחת בוקר, מנה עיקרית, תוספות, שתייה, כללי.

ענה **אך ורק** בפורמט JSON הבא (ללא markdown, ללא backticks):
{
  "name": "שם המתכון",
  "ingredients": ["כמות + מרכיב 1", "כמות + מרכיב 2"],
  "steps": ["שלב 1", "שלב 2"],
  "prep_time": "xx דקות",
  "suggested_categories": ["קטגוריה1", "קטגוריה2"],
  "notes": "הערות אם יש"
}`;

export async function POST(request: Request) {
  try {
    const { url } = await request.json();
    if (!url) {
      return NextResponse.json({ error: "חסר קישור" }, { status: 400 });
    }

    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      return NextResponse.json({ error: "מפתח API חסר בהגדרות" }, { status: 500 });
    }

    // ── Block known walled-garden sites ──
    if (/instagram\.com|tiktok\.com|facebook\.com/i.test(url)) {
      return NextResponse.json(
        {
          error:
            "האתר הזה חוסם גישה. העתיקו את הכיתוב של המתכון והשתמשו ב\"הדבקת טקסט\" 📋 או צלמו מסך והעלו תמונות 📸",
        },
        { status: 400 }
      );
    }

    const isYouTube = /youtube\.com|youtu\.be/i.test(url);

    // ── Extract YouTube video ID for better fetching ──
    let youtubeVideoId = "";
    if (isYouTube) {
      const match = url.match(
        /(?:youtube\.com\/watch\?v=|youtu\.be\/|youtube\.com\/shorts\/)([a-zA-Z0-9_-]{11})/
      );
      if (match) youtubeVideoId = match[1];
    }

    // ── Fetch page content ──
    let pageContent = "";
    const fetchUrls: string[] = [url];

    // For YouTube, also try fetching the oEmbed data for extra metadata
    if (youtubeVideoId) {
      fetchUrls.push(
        `https://www.youtube.com/watch?v=${youtubeVideoId}`,
        `https://noembed.com/embed?url=https://www.youtube.com/watch?v=${youtubeVideoId}`
      );
    }

    for (const fetchUrl of fetchUrls) {
      try {
        const res = await fetch(fetchUrl, {
          headers: {
            "User-Agent":
              "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
            Accept: "text/html,application/xhtml+xml,application/json,*/*",
            "Accept-Language": "he-IL,he;q=0.9,en;q=0.8",
          },
          signal: AbortSignal.timeout(15000),
        });
        const text = await res.text();

        // If it's JSON (oEmbed), append as structured data
        if (fetchUrl.includes("noembed.com")) {
          try {
            const meta = JSON.parse(text);
            pageContent += `\n\nVideo Title: ${meta.title || ""}\nAuthor: ${meta.author_name || ""}\n`;
          } catch {
            // Not JSON, skip
          }
        } else {
          // Strip HTML for main content
          const cleaned = text
            .replace(/<script[^>]*>[\s\S]*?<\/script>/gi, "")
            .replace(/<style[^>]*>[\s\S]*?<\/style>/gi, "")
            .replace(/<[^>]+>/g, " ")
            .replace(/&[a-z]+;/gi, " ")
            .replace(/\s+/g, " ")
            .trim();
          pageContent += cleaned + "\n";
        }
      } catch {
        // Continue to next URL if one fails
      }
    }

    // Trim to reasonable size for Gemini context
    pageContent = pageContent.trim().slice(0, 25000);

    if (pageContent.length < 30) {
      return NextResponse.json(
        { error: "לא הצלחתי לקרוא את הדף. ודאי שהקישור נכון ונסי שוב." },
        { status: 400 }
      );
    }

    // ── Ask Gemini ──
    const genAI = new GoogleGenerativeAI(apiKey);
    const model = genAI.getGenerativeModel({ model: "gemini-1.5-flash" });

    let contextNote = "";
    if (isYouTube) {
      contextNote = `\n\nזהו סרטון מיוטיוב. חפש את המתכון בתיאור הסרטון, בכתוביות, בתגובות מוצמדות, או בכל טקסט רלוונטי. שים לב במיוחד לרשימות מרכיבים ולמספרים. אם יש מידע חלקי בלבד, חלץ מה שאפשר וציין "השלימו ידנית מהסרטון" בהערות.`;
    }

    const result = await model.generateContent([
      { text: SYSTEM_PROMPT + contextNote },
      { text: `קישור: ${url}\n\nתוכן הדף:\n${pageContent}` },
    ]);

    const text = result.response.text();
    const cleaned = text.replace(/```json\s*/gi, "").replace(/```\s*/g, "").trim();
    const parsed = JSON.parse(cleaned);

    return NextResponse.json({
      name: String(parsed.name || "מתכון ללא שם"),
      ingredients: Array.isArray(parsed.ingredients) ? parsed.ingredients.map(String) : [],
      steps: Array.isArray(parsed.steps) ? parsed.steps.map(String) : [],
      prep_time: String(parsed.prep_time || ""),
      suggested_categories: Array.isArray(parsed.suggested_categories)
        ? parsed.suggested_categories.map(String)
        : [],
      notes: String(parsed.notes || ""),
    });
  } catch (error: any) {
    console.error("Smart Chef link extract error:", error);
    return NextResponse.json(
      { error: "שגיאה בחילוץ: " + (error.message || "נסי שוב") },
      { status: 500 }
    );
  }
}
