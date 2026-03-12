// components/RecipeDetail.tsx
"use client";

import { useState } from "react";
import {
  X,
  Share2,
  Trash2,
  ExternalLink,
  Clock,
  Loader2,
  AlertTriangle,
} from "lucide-react";
import { createClient } from "@/lib/supabase";
import type { Recipe, Category } from "@/types";

interface Props {
  recipe: Recipe;
  categories: Category[];
  recipeCategoryIds: string[];
  onClose: () => void;
  onDeleted: () => void;
}

export default function RecipeDetail({
  recipe,
  categories,
  recipeCategoryIds,
  onClose,
  onDeleted,
}: Props) {
  const supabase = createClient();
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const recipeCats = categories.filter((c) =>
    recipeCategoryIds.includes(c.id)
  );

  // ═══ SHARE via Web Share API ═══
  const handleShare = async () => {
    const text = formatRecipeText(recipe, recipeCats);
    if (navigator.share) {
      try {
        await navigator.share({ title: recipe.name, text });
      } catch {}
    } else {
      await navigator.clipboard.writeText(text);
      alert("המתכון הועתק!");
    }
  };

  // ═══ DELETE ═══
  const handleDelete = async () => {
    setDeleting(true);
    // Remove junction rows first
    await supabase
      .from("recipe_categories")
      .delete()
      .eq("recipe_id", recipe.id);
    const { error } = await supabase
      .from("recipes")
      .delete()
      .eq("id", recipe.id);
    if (!error) {
      onDeleted();
    } else {
      alert("שגיאה: " + error.message);
      setDeleting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-sm flex items-end sm:items-center justify-center animate-fade-in">
      <div className="bg-[#FFF8F0] w-full max-w-lg max-h-[94dvh] rounded-t-[32px] sm:rounded-[32px] overflow-y-auto shadow-2xl animate-slide-up">
        {/* ═══ HEADER ═══ */}
        <div className="sticky top-0 z-10 bg-[#FFF8F0]/96 backdrop-blur-md px-6 pt-5 pb-3 border-b-2 border-vanilla-200">
          <div className="flex items-center justify-between">
            <button
              onClick={onClose}
              className="w-12 h-12 min-h-0 rounded-full bg-vanilla-200 hover:bg-vanilla-300 flex items-center justify-center transition-colors"
            >
              <X className="w-6 h-6 text-kitchen-brown" />
            </button>
            <div className="flex items-center gap-2">
              <button
                onClick={handleShare}
                className="w-12 h-12 min-h-0 rounded-full bg-sage-100 hover:bg-sage-200 flex items-center justify-center transition-colors"
                aria-label="שיתוף"
              >
                <Share2 className="w-5 h-5 text-sage-600" />
              </button>
              <button
                onClick={() => setShowDeleteConfirm(true)}
                className="w-12 h-12 min-h-0 rounded-full bg-red-50 hover:bg-red-100 flex items-center justify-center transition-colors"
                aria-label="מחיקה"
              >
                <Trash2 className="w-5 h-5 text-red-400" />
              </button>
            </div>
          </div>
        </div>

        <div className="px-6 py-6 space-y-7">
          {/* ═══ TITLE ═══ */}
          <div className="text-center animate-fade-in-up">
            <div className="w-24 h-24 mx-auto rounded-3xl bg-gradient-to-br from-peach-100 via-vanilla-100 to-sage-50 flex items-center justify-center text-[52px] mb-5 shadow-lg shadow-peach-200/20">
              {recipeCats[0]?.emoji || "🍽️"}
            </div>
            <h2 className="font-display font-extrabold text-[30px] text-kitchen-darkBrown leading-tight">
              {recipe.name}
            </h2>

            {/* Category tags */}
            {recipeCats.length > 0 && (
              <div className="flex flex-wrap justify-center gap-2 mt-3">
                {recipeCats.map((c) => (
                  <span
                    key={c.id}
                    className="text-[15px] px-3 py-1.5 bg-sage-50 border border-sage-200 rounded-full text-sage-600"
                  >
                    {c.emoji} {c.name}
                  </span>
                ))}
              </div>
            )}

            {/* Prep time */}
            {recipe.prep_time && (
              <div className="mt-3 flex items-center justify-center gap-2 text-[18px] text-kitchen-warmGray">
                <Clock className="w-5 h-5" />
                {recipe.prep_time}
              </div>
            )}

            {recipe.source_url && (
              <a
                href={recipe.source_url}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 mt-3 text-[16px] text-peach-600 hover:text-peach-700 transition-colors min-h-0 h-auto"
              >
                <ExternalLink className="w-4 h-4" />
                מקור המתכון
              </a>
            )}
          </div>

          {/* ═══ INGREDIENTS ═══ */}
          <div
            className="animate-fade-in-up"
            style={{ animationDelay: "0.1s" }}
          >
            <h3 className="font-display font-bold text-[24px] text-kitchen-darkBrown mb-3 flex items-center gap-3">
              <span className="w-10 h-10 rounded-xl bg-peach-100 flex items-center justify-center text-[22px]">
                🥕
              </span>
              מרכיבים
            </h3>
            <div className="bg-white rounded-3xl border-2 border-vanilla-200 divide-y-2 divide-vanilla-100 overflow-hidden">
              {recipe.ingredients.map((ing, i) => (
                <div
                  key={i}
                  className="px-5 py-4 text-[22px] text-kitchen-text flex items-start gap-3"
                >
                  <span className="w-3 h-3 mt-3 rounded-full bg-peach-300 shrink-0" />
                  {ing}
                </div>
              ))}
            </div>
          </div>

          {/* ═══ STEPS ═══ */}
          <div
            className="animate-fade-in-up"
            style={{ animationDelay: "0.15s" }}
          >
            <h3 className="font-display font-bold text-[24px] text-kitchen-darkBrown mb-3 flex items-center gap-3">
              <span className="w-10 h-10 rounded-xl bg-sage-100 flex items-center justify-center text-[22px]">
                👩‍🍳
              </span>
              שלבי הכנה
            </h3>
            <div className="space-y-3">
              {recipe.steps.map((step, i) => (
                <div
                  key={i}
                  className="flex gap-4 bg-white rounded-3xl border-2 border-vanilla-200 p-5"
                >
                  <span className="w-11 h-11 min-h-0 shrink-0 rounded-xl bg-gradient-to-br from-sage-400 to-sage-600 text-white flex items-center justify-center font-display font-bold text-[18px]">
                    {i + 1}
                  </span>
                  <p className="text-[22px] text-kitchen-text leading-relaxed pt-1">
                    {step}
                  </p>
                </div>
              ))}
            </div>
          </div>

          {/* ═══ NOTES ═══ */}
          {recipe.notes && (
            <div
              className="animate-fade-in-up"
              style={{ animationDelay: "0.2s" }}
            >
              <h3 className="font-display font-bold text-[24px] text-kitchen-darkBrown mb-3 flex items-center gap-3">
                <span className="w-10 h-10 rounded-xl bg-vanilla-200 flex items-center justify-center text-[22px]">
                  💡
                </span>
                הערות
              </h3>
              <div className="bg-vanilla-100 rounded-3xl p-5 text-[22px] text-kitchen-text leading-relaxed">
                {recipe.notes}
              </div>
            </div>
          )}

          <p className="text-center text-[15px] text-kitchen-warmGray pb-4">
            נוסף{" "}
            {new Date(recipe.created_at).toLocaleDateString("he-IL", {
              year: "numeric",
              month: "long",
              day: "numeric",
            })}
          </p>
        </div>

        {/* ══════════════════════════════════════════
            FULL-SCREEN DELETE CONFIRMATION
           ══════════════════════════════════════════ */}
        {showDeleteConfirm && (
          <div className="fixed inset-0 z-[70] bg-[#FFF8F0] flex flex-col items-center justify-center px-8 animate-fade-in">
            {/* Warning icon */}
            <div className="w-28 h-28 rounded-full bg-red-50 flex items-center justify-center mb-6 animate-scale-in">
              <AlertTriangle className="w-16 h-16 text-red-500" />
            </div>

            <h2 className="font-display font-extrabold text-[32px] text-kitchen-darkBrown text-center mb-3">
              האם אתה בטוח?
            </h2>
            <p className="text-[22px] text-kitchen-textLight text-center leading-relaxed mb-3 max-w-sm">
              המתכון הבא יימחק לצמיתות:
            </p>
            <p className="text-[24px] font-display font-bold text-kitchen-darkBrown text-center mb-10">
              &quot;{recipe.name}&quot;
            </p>

            <div className="w-full max-w-sm space-y-4">
              {/* DELETE — RED, huge */}
              <button
                onClick={handleDelete}
                disabled={deleting}
                className="w-full py-6 bg-red-500 hover:bg-red-600 text-white font-display font-extrabold text-[26px] rounded-3xl transition-colors flex items-center justify-center gap-3 shadow-xl shadow-red-500/20 active:scale-[0.97]"
              >
                {deleting ? (
                  <Loader2 className="w-8 h-8 animate-spin" />
                ) : (
                  <>
                    <Trash2 className="w-7 h-7" />
                    כן, מחקי לצמיתות
                  </>
                )}
              </button>

              {/* CANCEL — GREEN, huge */}
              <button
                onClick={() => setShowDeleteConfirm(false)}
                className="w-full py-6 bg-sage-500 hover:bg-sage-600 text-white font-display font-extrabold text-[26px] rounded-3xl transition-colors flex items-center justify-center gap-3 shadow-xl shadow-sage-500/20 active:scale-[0.97]"
              >
                לא, החזירי אותי
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}

function formatRecipeText(recipe: Recipe, cats: Category[]): string {
  let t = `🍽️ ${recipe.name}\n`;
  if (recipe.prep_time) t += `⏱ ${recipe.prep_time}\n`;
  if (cats.length) t += `📁 ${cats.map((c) => c.emoji + " " + c.name).join(", ")}\n`;
  t += `\n🥕 מרכיבים:\n`;
  recipe.ingredients.forEach((i) => (t += `• ${i}\n`));
  t += `\n👩‍🍳 שלבי הכנה:\n`;
  recipe.steps.forEach((s, i) => (t += `${i + 1}. ${s}\n`));
  if (recipe.notes) t += `\n💡 ${recipe.notes}\n`;
  t += `\n✨ מהכספת של המתכונים`;
  return t;
}
