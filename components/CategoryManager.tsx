// components/CategoryManager.tsx
"use client";

import { useState } from "react";
import { X, Plus, Trash2, Loader2, AlertTriangle } from "lucide-react";
import { createClient } from "@/lib/supabase";
import type { Category } from "@/types";

const EMOJIS = [
  "🍰","🥗","🍝","🍲","🥘","🍳","🥐","🍕","🎂","🍪",
  "🥩","🐟","🥬","🍜","☕","🫓","🥧","🧁","🫕","🥙",
  "🍱","🧆","🥞","🍔","🌮","🫔","🧀","🍫","🍩","🫛",
];

interface Props {
  categories: Category[];
  categoryCounts: Record<string, number>;
  onClose: () => void;
  onUpdated: () => void;
}

export default function CategoryManager({
  categories,
  categoryCounts,
  onClose,
  onUpdated,
}: Props) {
  const supabase = createClient();
  const [newName, setNewName] = useState("");
  const [newEmoji, setNewEmoji] = useState("🍽️");
  const [saving, setSaving] = useState(false);
  const [deleteTarget, setDeleteTarget] = useState<Category | null>(null);
  const [deleting, setDeleting] = useState(false);

  const handleAdd = async () => {
    if (!newName.trim()) return;
    setSaving(true);
    const { data: { user } } = await supabase.auth.getUser();
    if (!user) { setSaving(false); return; }
    await supabase.from("categories").insert({
      user_id: user.id,
      name: newName.trim(),
      emoji: newEmoji,
    });
    setNewName("");
    setNewEmoji("🍽️");
    setSaving(false);
    onUpdated();
  };

  const handleDelete = async () => {
    if (!deleteTarget) return;
    setDeleting(true);
    await supabase.from("recipe_categories").delete().eq("category_id", deleteTarget.id);
    await supabase.from("categories").delete().eq("id", deleteTarget.id);
    setDeleteTarget(null);
    setDeleting(false);
    onUpdated();
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-sm flex items-end sm:items-center justify-center animate-fade-in">
      <div className="bg-[#FFF8F0] w-full max-w-lg max-h-[88dvh] rounded-t-[32px] sm:rounded-[32px] overflow-y-auto shadow-2xl animate-slide-up">
        <div className="sticky top-0 z-10 bg-[#FFF8F0]/96 backdrop-blur-md px-6 pt-5 pb-3 flex items-center justify-between border-b-2 border-vanilla-200">
          <h2 className="font-display font-bold text-[24px] text-kitchen-darkBrown">
            📚 ניהול תיקיות
          </h2>
          <button onClick={onClose} className="w-12 h-12 min-h-0 rounded-full bg-vanilla-200 hover:bg-vanilla-300 flex items-center justify-center transition-colors">
            <X className="w-6 h-6 text-kitchen-brown" />
          </button>
        </div>

        <div className="px-6 py-5 space-y-6">
          {/* Add new */}
          <div className="bg-white rounded-3xl border-2 border-vanilla-200 p-5 space-y-4">
            <p className="font-display font-bold text-[22px] text-kitchen-darkBrown">תיקייה חדשה</p>
            <div className="flex flex-wrap gap-2">
              {EMOJIS.map((e) => (
                <button key={e} onClick={() => setNewEmoji(e)} className={`w-11 h-11 min-h-0 rounded-xl text-[22px] flex items-center justify-center transition-all ${newEmoji === e ? "bg-sage-200 scale-110 ring-2 ring-sage-400" : "bg-vanilla-100 hover:bg-vanilla-200"}`}>
                  {e}
                </button>
              ))}
            </div>
            <div className="flex gap-2">
              <input type="text" value={newName} onChange={(e) => setNewName(e.target.value)} placeholder='למשל: "עוגות", "פסח"' className="flex-1 px-4 py-4 text-[20px] bg-vanilla-50 rounded-xl border-2 border-vanilla-300 focus:border-sage-400 outline-none" onKeyDown={(e) => e.key === "Enter" && handleAdd()} />
              <button onClick={handleAdd} disabled={saving || !newName.trim()} className="px-6 py-4 min-h-0 bg-sage-500 hover:bg-sage-600 text-white rounded-xl font-display font-bold text-[20px] disabled:opacity-40 transition-colors flex items-center gap-2">
                {saving ? <Loader2 className="w-5 h-5 animate-spin" /> : <Plus className="w-5 h-5" />}
              </button>
            </div>
          </div>

          {/* Existing */}
          {categories.length === 0 ? (
            <p className="text-center text-[22px] text-kitchen-warmGray py-8">עדיין אין תיקיות<br />צרי את הראשונה למעלה ☝️</p>
          ) : (
            <div className="space-y-2">
              {categories.map((cat) => (
                <div key={cat.id} className="flex items-center justify-between bg-white rounded-2xl border-2 border-vanilla-200 px-5 py-4">
                  <div className="flex items-center gap-3">
                    <span className="text-[30px]">{cat.emoji}</span>
                    <div>
                      <span className="font-display font-bold text-[22px] text-kitchen-darkBrown block">{cat.name}</span>
                      <span className="text-[15px] text-kitchen-warmGray">{categoryCounts[cat.id] || 0} מתכונים</span>
                    </div>
                  </div>
                  <button onClick={() => setDeleteTarget(cat)} className="w-12 h-12 min-h-0 rounded-xl bg-red-50 hover:bg-red-100 flex items-center justify-center transition-colors">
                    <Trash2 className="w-5 h-5 text-red-400" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Full-screen delete confirmation */}
        {deleteTarget && (
          <div className="fixed inset-0 z-[70] bg-[#FFF8F0] flex flex-col items-center justify-center px-8 animate-fade-in">
            <div className="w-24 h-24 rounded-full bg-red-50 flex items-center justify-center mb-6 animate-scale-in">
              <AlertTriangle className="w-14 h-14 text-red-500" />
            </div>
            <h2 className="font-display font-extrabold text-[30px] text-kitchen-darkBrown text-center mb-3">מחיקת תיקייה?</h2>
            <p className="text-[22px] text-kitchen-textLight text-center mb-2">&quot;{deleteTarget.emoji} {deleteTarget.name}&quot;</p>
            <p className="text-[18px] text-kitchen-warmGray text-center mb-10">המתכונים עצמם לא יימחקו — רק התיוג יוסר.</p>
            <div className="w-full max-w-sm space-y-4">
              <button onClick={handleDelete} disabled={deleting} className="w-full py-6 bg-red-500 hover:bg-red-600 text-white font-display font-extrabold text-[24px] rounded-3xl transition-colors flex items-center justify-center gap-3 shadow-xl shadow-red-500/20 active:scale-[0.97]">
                {deleting ? <Loader2 className="w-7 h-7 animate-spin" /> : <><Trash2 className="w-7 h-7" />כן, מחקי</>}
              </button>
              <button onClick={() => setDeleteTarget(null)} className="w-full py-6 bg-sage-500 hover:bg-sage-600 text-white font-display font-extrabold text-[24px] rounded-3xl transition-colors flex items-center justify-center gap-3 shadow-xl shadow-sage-500/20 active:scale-[0.97]">
                לא, החזירי אותי
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
