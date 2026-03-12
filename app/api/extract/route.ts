// app/api/extract/route.ts — "Smart Chef" multi-image extraction
import { GoogleGenerativeAI } from "@google/generative-ai";
import { NextResponse } from "next/server";

export const runtime = "edge";

const SYSTEM_PROMPT = `אתה "השף החכם" — עוזר בינה מלאכותית שמחלץ מתכונים מתמונות.

כללים חשובים:
• אל תמציא מרכיבים, כמויות או שלבים שאינם מופיעים בתמונות.
• אם מרכיבים או שלבים לא ברורים — כתוב "לא ברור מהתמונה, יש להשלים ידנית" ואל תנחש.
• אם יש מספר תמונות, אחד הכל למתכון אחד מלא.
• הפלט חייב להיות בעברית נקייה ופשוטה.
• מרכיבים: כתוב כל מרכיב כנקודה עם כמות מדויקת (אם נראית).
• שלבי הכנה: ממוספרים, קצרים ובהירים.
• זמן הכנה: אם מופיע — כתוב. אם לא — כתוב "לא צוין".
• הצע 1-3 קטגוריות מתאימות (למשל: עוגות, סלטים, בשרי, חלבי, מאפים, דגים, מרקים, קינוחים, חגים, בריאות, טבעוני, פסח).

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
    const { images } = await request.json();

    if (!images || !Array.isArray(images) || images.length === 0) {
      return NextResponse.json({ error: "חסרות תמונות" }, { status: 400 });
    }
    if (images.length > 5) {
      return NextResponse.json({ error: "ניתן להעלות עד 5 תמונות" }, { status: 400 });
    }

    const apiKey = process.env.GEMINI_API_KEY;
    if (!apiKey) {
      return NextResponse.json({ error: "מפתח API חסר בהגדרות" }, { status: 500 });
    }

    const genAI = new GoogleGenerativeAI(apiKey);
    const model = genAI.getGenerativeModel({ model: "gemini-1.5-flash" });

    const parts: any[] = [{ text: SYSTEM_PROMPT }];
    for (const img of images) {
      parts.push({ inlineData: { mimeType: img.mimeType, data: img.data } });
    }
    if (images.length > 1) {
      parts.push({ text: `מצורפות ${images.length} תמונות של אותו מתכון. אנא אחד את כל המידע מכל התמונות למתכון אחד שלם.` });
    }

    const result = await model.generateContent(parts);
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
    console.error("Smart Chef extract error:", error);
    return NextResponse.json(
      { error: "שגיאה בחילוץ: " + (error.message || "נסי שוב") },
      { status: 500 }
    );
  }
}
