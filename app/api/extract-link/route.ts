// app/api/extract-link/route.ts — "Smart Chef" link + video extraction
import { GoogleGenerativeAI } from "@google/generative-ai";
import { NextResponse } from "next/server";

export const runtime = "edge";

const SYSTEM_PROMPT = `אתה "השף החכם" — עוזר בינה מלאכותית שמחלץ מתכונים מתוכן של דפי אינטרנט וסרטוני וידאו.

כללים חשובים:
• אל תמציא מרכיבים, כמויות או שלבים שלא מופיעים בתוכן.
• אם מידע חסר — כתוב "לא צוין בתוכן המקורי" ואל תנחש.
• עבור סרטוני יוטיוב/רילס — נתח את תיאור הסרטון, כתוביות, ותגובות מוצמדות.
• הפלט חייב להיות בעברית נקייה ופשוטה. תרגם אם המקור בשפה אחרת.
• מרכיבים: כתוב כל מרכיב עם כמות מדויקת.
• שלבי הכנה: ממוספרים, קצרים ובהירים.
• זמן הכנה: אם מופיע — כתוב. אם לא — כתוב "לא צוין".
• הצע 1-3 קטגוריות מתאימות.

ענה **אך ורק** בפורמט JSON הבא (ללא markdown, ללא backticks):
{
  "name": "שם המתכון",
  "ingredients": ["כמות + מרכיב 1", "כמות + מרכיב 2"],
  "steps": ["שלב 1", "שלב 2"],
  "prep_time": "xx דקות",
  "suggested_categories": ["קטגוריה1", "קטגוריה2"]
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

    // Detect video URLs
    const isYouTube = /youtube\.com|youtu\.be/i.test(url);
    const isInstagramReel = /instagram\.com\/reel/i.test(url);
    const isTikTok = /tiktok\.com/i.test(url);
    const isVideo = isYouTube || isInstagramReel || isTikTok;

    // Fetch page content
    let pageContent = "";
    try {
      const res = await fetch(url, {
        headers: {
          "User-Agent": "Mozilla/5.0 (compatible; RecipeVault/2.0)",
          Accept: "text/html,application/xhtml+xml,*/*",
        },
        signal: AbortSignal.timeout(15000),
      });
      const html = await res.text();
      pageContent = html
        .replace(/<script[^>]*>[\s\S]*?<\/script>/gi, "")
        .replace(/<style[^>]*>[\s\S]*?<\/style>/gi, "")
        .replace(/<[^>]+>/g, " ")
        .replace(/\s+/g, " ")
        .trim()
        .slice(0, 20000);
    } catch {
      return NextResponse.json(
        { error: "לא הצלחתי לגשת לקישור. בדקי שהוא תקין." },
        { status: 400 }
      );
    }

    if (pageContent.length < 30) {
      return NextResponse.json(
        { error: "הדף ריק או חסום. נסי להעלות צילום מסך במקום." },
        { status: 400 }
      );
    }

    const genAI = new GoogleGenerativeAI(apiKey);
    const model = genAI.getGenerativeModel({ model: "gemini-1.5-flash" });

    let contextNote = "";
    if (isVideo) {
      contextNote = `\n\nזהו קישור לסרטון. נתח את תיאור הסרטון, מטא-דאטה, כתוביות אם יש, ותגובות מוצמדות כדי לחלץ את המתכון. אם אין מספיק מידע למתכון מלא, כתוב את מה שנמצא וציין שיש להשלים ידנית.`;
    }

    const result = await model.generateContent([
      { text: SYSTEM_PROMPT },
      { text: `קישור: ${url}${contextNote}\n\nתוכן הדף:\n${pageContent}` },
    ]);

    const text = result.response.text();
    const cleaned = text.replace(/```json\s*/gi, "").replace(/```\s*/g, "").trim();
    const parsed = JSON.parse(cleaned);

    return NextResponse.json({
      name: String(parsed.name || "מתכון ללא שם"),
      ingredients: Array.isArray(parsed.ingredients) ? parsed.ingredients.map(String) : [],
      steps: Array.isArray(parsed.steps) ? parsed.steps.map(String) : [],
      prep_time: String(parsed.prep_time || ""),
      suggested_categories: Array.isArray(parsed.suggested_categories) ? parsed.suggested_categories.map(String) : [],
    });
  } catch (error: any) {
    console.error("Smart Chef link extract error:", error);
    return NextResponse.json(
      { error: "שגיאה בחילוץ: " + (error.message || "נסי שוב") },
      { status: 500 }
    );
  }
}
