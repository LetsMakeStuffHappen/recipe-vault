// app/api/extract-text/route.ts — Smart Chef: parse raw pasted text into a structured recipe
import { GoogleGenerativeAI } from "@google/generative-ai";
import { NextResponse } from "next/server";

export const runtime = "edge";

const SYSTEM_PROMPT = `אתה "השף החכם" — עוזר בינה מלאכותית שמסדר מתכונים מטקסט חופשי.

המשתמש העתיק טקסט מאיפשהו (אינסטגרם, פייסבוק, טיקטוק, וואטסאפ, אתר, או כל מקור אחר).
הטקסט עשוי להיות מבולגן — תיאור ארוך, אימוג׳ים, שורות ריקות, שפות מעורבות, קיצורים.

המשימה שלך:
1. זהה את **שם המתכון** — אם אין שם ברור, המצא שם תיאורי בעברית.
2. חלץ את **רשימת המרכיבים** — כל מרכיב עם כמות מדויקת אם קיימת.
3. חלץ את **שלבי ההכנה** — ממוספרים, ברורים, בעברית פשוטה.
4. חלץ **זמן הכנה** אם מוזכר.
5. הצע 1-3 **קטגוריות** מתאימות.
6. הוסף **הערות** אם יש טיפים או מידע נוסף שימושי.

## כללים מחייבים:
- **אל תמציא מרכיבים או שלבים שלא מופיעים בטקסט.**
- אם חסר מידע (למשל אין כמויות) — כתוב את המרכיב בלי כמות, אל תנחש.
- אם הטקסט בשפה אחרת — תרגם הכל לעברית.
- נקה את הטקסט מאימוג׳ים מיותרים, האשטגים, ותגיות של משתמשים.
- קטגוריות לבחירה: עוגות, סלטים, בשרי, חלבי, מאפים, דגים, מרקים, קינוחים, פסח, חג, טבעוני, בריא, ארוחת בוקר, מנה עיקרית, תוספות, שתייה, כללי.

ענה **אך ורק** בפורמט JSON הבא (ללא markdown, ללא backticks):
{
  "name": "שם המתכון",
  "ingredients": ["כמות + מרכיב 1", "כמות + מרכיב 2"],
  "steps": ["שלב 1", "שלב 2"],
  "prep_time": "xx דקות",
  "suggested_categories": ["קטגוריה1"],
  "notes": "הערות אם יש"
}`;

export async function POST(request: Request) {
  try {
    const { text } = await request.json();

    if (!text || typeof text !== "string" || text.trim().length < 10) {
      return NextResponse.json(
        { error: "הטקסט קצר מדי. הדביקי טקסט עם מרכיבים או הוראות הכנה." },
        { status: 400 }
      );
    }

    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      return NextResponse.json(
        { error: "מפתח API חסר בהגדרות" },
        { status: 500 }
      );
    }

    // Trim very long texts to stay within context limits
    const trimmedText = text.trim().slice(0, 15000);

    const genAI = new GoogleGenerativeAI(apiKey);
    const model = genAI.getGenerativeModel({ model: "gemini-1.5-flash" });

    const result = await model.generateContent([
      { text: SYSTEM_PROMPT },
      { text: `הטקסט שהמשתמש הדביק:\n\n${trimmedText}` },
    ]);

    const responseText = result.response.text();
    const cleaned = responseText
      .replace(/```json\s*/gi, "")
      .replace(/```\s*/g, "")
      .trim();

    const parsed = JSON.parse(cleaned);

    return NextResponse.json({
      name: String(parsed.name || "מתכון ללא שם"),
      ingredients: Array.isArray(parsed.ingredients)
        ? parsed.ingredients.map(String)
        : [],
      steps: Array.isArray(parsed.steps) ? parsed.steps.map(String) : [],
      prep_time: String(parsed.prep_time || ""),
      suggested_categories: Array.isArray(parsed.suggested_categories)
        ? parsed.suggested_categories.map(String)
        : [],
      notes: String(parsed.notes || ""),
    });
  } catch (error: any) {
    console.error("Smart Chef text extract error:", error);
    return NextResponse.json(
      { error: "השף החכם נתקל בבעיה: " + (error.message || "נסי שוב") },
      { status: 500 }
    );
  }
}
