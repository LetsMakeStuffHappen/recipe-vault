// components/AddRecipeModal.tsx
"use client";

import { useRef, useState } from "react";
import {
  X,
  Camera,
  Link2,
  PenLine,
  Loader2,
  Sparkles,
  Check,
  ChevronLeft,
  ImagePlus,
  Trash2,
  Plus,
  Video,
  FileText,
  ClipboardPaste,
} from "lucide-react";
import { createClient } from "@/lib/supabase";
import type { Category, ExtractedRecipe } from "@/types";

type Mode = "choose" | "photo" | "link" | "paste" | "manual" | "draft";

interface Props {
  categories: Category[];
  onClose: () => void;
  onSaved: () => void;
  onCategoryCreated: () => void;
}

const EMOJI_LIST = [
  "🍰","🥗","🍝","🍲","🥘","🍳","🥐","🍕","🎂","🍪","🥩","🐟","🥬","🍜","☕","🫓","🥧","🧁","🫕","🥙",
];

export default function AddRecipeModal({
  categories,
  onClose,
  onSaved,
  onCategoryCreated,
}: Props) {
  const supabase = createClient();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [mode, setMode] = useState<Mode>("choose");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  // Recipe data
  const [name, setName] = useState("");
  const [ingredients, setIngredients] = useState<string[]>([""]);
  const [steps, setSteps] = useState<string[]>([""]);
  const [prepTime, setPrepTime] = useState("");
  const [notes, setNotes] = useState("");
  const [selectedCategoryIds, setSelectedCategoryIds] = useState<string[]>([]);
  const [sourceUrl, setSourceUrl] = useState("");
  const [pastedText, setPastedText] = useState("");

  // Multi-image
  const [selectedImages, setSelectedImages] = useState<
    { base64: string; mimeType: string; preview: string }[]
  >([]);

  // Create category on the fly
  const [showNewCategory, setShowNewCategory] = useState(false);
  const [newCatName, setNewCatName] = useState("");
  const [newCatEmoji, setNewCatEmoji] = useState("🍽️");
  const [savingCat, setSavingCat] = useState(false);

  // ═══════════ MULTI-IMAGE HANDLING ═══════════
  const handleFilesSelected = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []).slice(0, 5);
    if (files.length === 0) return;

    const newImages: typeof selectedImages = [];
    for (const file of files) {
      const base64 = await fileToBase64(file);
      newImages.push({
        base64,
        mimeType: file.type,
        preview: URL.createObjectURL(file),
      });
    }

    setSelectedImages((prev) => [...prev, ...newImages].slice(0, 5));
    // Reset input so same files can be re-selected
    if (fileInputRef.current) fileInputRef.current.value = "";
  };

  const removeImage = (index: number) => {
    setSelectedImages((prev) => prev.filter((_, i) => i !== index));
  };

  // ═══════════ AI PHOTO EXTRACTION ═══════════
  const handlePhotoExtract = async () => {
    if (selectedImages.length === 0) return;
    setLoading(true);
    setError("");

    try {
      const res = await fetch("/api/extract", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          images: selectedImages.map((img) => ({
            data: img.base64,
            mimeType: img.mimeType,
          })),
        }),
      });

      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || "שגיאה בחילוץ");
      }

      applyExtracted(await res.json());
    } catch (err: any) {
      setError(err.message || "משהו השתבש, נסי שוב");
      setLoading(false);
    }
  };

  // ═══════════ AI LINK EXTRACTION ═══════════
  const handleLinkExtract = async () => {
    if (!sourceUrl.trim()) return;
    setLoading(true);
    setError("");

    try {
      const res = await fetch("/api/extract-link", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ url: sourceUrl.trim() }),
      });

      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || "שגיאה בחילוץ מהקישור");
      }

      applyExtracted(await res.json());
    } catch (err: any) {
      setError(err.message || "לא הצלחתי לקרוא את הקישור");
      setLoading(false);
    }
  };

  // ═══════════ AI TEXT EXTRACTION (PASTE) ═══════════
  const handlePasteExtract = async () => {
    if (!pastedText.trim() || pastedText.trim().length < 10) {
      setError("הטקסט קצר מדי. הדביקי טקסט עם מרכיבים או הוראות הכנה.");
      return;
    }
    setLoading(true);
    setError("");

    try {
      const res = await fetch("/api/extract-text", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ text: pastedText.trim() }),
      });

      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || "שגיאה בחילוץ מהטקסט");
      }

      applyExtracted(await res.json());
    } catch (err: any) {
      setError(err.message || "לא הצלחתי לעבד את הטקסט");
      setLoading(false);
    }
  };

  const applyExtracted = (data: ExtractedRecipe) => {
    setName(data.name);
    setIngredients(data.ingredients.length > 0 ? data.ingredients : [""]);
    setSteps(data.steps.length > 0 ? data.steps : [""]);
    setPrepTime(data.prep_time || "");

    // Auto-match suggested categories
    if (data.suggested_categories) {
      const matched = categories
        .filter(
          (c) =>
            data.suggested_categories.some(
              (sc) =>
                c.name === sc ||
                c.name.includes(sc) ||
                sc.includes(c.name)
            )
        )
        .map((c) => c.id);
      setSelectedCategoryIds(matched);
    }

    setLoading(false);
    setMode("draft");
  };

  // ═══════════ TOGGLE CATEGORY ═══════════
  const toggleCategory = (catId: string) => {
    setSelectedCategoryIds((prev) =>
      prev.includes(catId)
        ? prev.filter((id) => id !== catId)
        : [...prev, catId]
    );
  };

  // ═══════════ CREATE CATEGORY ON THE FLY ═══════════
  const handleCreateCategory = async () => {
    if (!newCatName.trim()) return;
    setSavingCat(true);

    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      setSavingCat(false);
      return;
    }

    const { data, error: insertErr } = await supabase
      .from("categories")
      .insert({
        user_id: user.id,
        name: newCatName.trim(),
        emoji: newCatEmoji,
      })
      .select()
      .single();

    if (data) {
      setSelectedCategoryIds((prev) => [...prev, data.id]);
      onCategoryCreated();
    }

    setNewCatName("");
    setNewCatEmoji("🍽️");
    setShowNewCategory(false);
    setSavingCat(false);
  };

  // ═══════════ SAVE RECIPE ═══════════
  const handleSave = async () => {
    if (!name.trim()) {
      setError("חסר שם למתכון");
      return;
    }

    setLoading(true);
    setError("");

    const {
      data: { user },
    } = await supabase.auth.getUser();
    if (!user) {
      setError("יש להתחבר מחדש");
      setLoading(false);
      return;
    }

    // Insert recipe
    const { data: recipe, error: recipeErr } = await supabase
      .from("recipes")
      .insert({
        user_id: user.id,
        name: name.trim(),
        ingredients: ingredients.filter((i) => i.trim()),
        steps: steps.filter((s) => s.trim()),
        prep_time: prepTime || null,
        source_url: sourceUrl || null,
        notes: notes || null,
      })
      .select()
      .single();

    if (recipeErr || !recipe) {
      setError("שגיאה בשמירה: " + (recipeErr?.message || ""));
      setLoading(false);
      return;
    }

    // Insert multi-tag links
    if (selectedCategoryIds.length > 0) {
      await supabase.from("recipe_categories").insert(
        selectedCategoryIds.map((cid) => ({
          recipe_id: recipe.id,
          category_id: cid,
        }))
      );
    }

    onSaved();
  };

  // ═══════════ LIST HELPERS ═══════════
  const updateItem = (
    list: string[],
    setter: (v: string[]) => void,
    index: number,
    val: string
  ) => {
    const u = [...list];
    u[index] = val;
    setter(u);
  };
  const addItem = (list: string[], setter: (v: string[]) => void) =>
    setter([...list, ""]);
  const removeItem = (
    list: string[],
    setter: (v: string[]) => void,
    index: number
  ) => setter(list.filter((_, i) => i !== index));

  return (
    <div className="fixed inset-0 z-50 bg-black/40 backdrop-blur-sm flex items-end sm:items-center justify-center animate-fade-in">
      <div className="bg-[#FFF8F0] w-full max-w-lg max-h-[94dvh] rounded-t-[32px] sm:rounded-[32px] overflow-y-auto shadow-2xl animate-slide-up">
        {/* ═══ HEADER ═══ */}
        <div className="sticky top-0 z-10 bg-[#FFF8F0]/96 backdrop-blur-md px-6 pt-5 pb-3 flex items-center justify-between border-b-2 border-vanilla-200">
          {mode !== "choose" && (
            <button
              onClick={() =>
                setMode(mode === "draft" ? "choose" : "choose")
              }
              className="w-12 h-12 min-h-0 rounded-full bg-vanilla-200 hover:bg-vanilla-300 flex items-center justify-center transition-colors"
            >
              <ChevronLeft className="w-6 h-6 text-kitchen-brown rotate-180" />
            </button>
          )}
          <h2 className="font-display font-bold text-[24px] text-kitchen-darkBrown flex-1 text-center">
            {mode === "choose" && "הוספת מתכון"}
            {mode === "photo" && "📸 העלאת תמונות"}
            {mode === "link" && "▶️ סרטון יוטיוב / קישור"}
            {mode === "paste" && "📋 הדבקת טקסט"}
            {mode === "manual" && "✏️ הזנה ידנית"}
            {mode === "draft" && "📋 טיוטה — בדקי ואשרי"}
          </h2>
          <button
            onClick={onClose}
            className="w-12 h-12 min-h-0 rounded-full bg-vanilla-200 hover:bg-vanilla-300 flex items-center justify-center transition-colors"
          >
            <X className="w-6 h-6 text-kitchen-brown" />
          </button>
        </div>

        <div className="px-6 py-5">
          {error && (
            <div className="mb-4 p-4 bg-red-50 border-2 border-red-200 rounded-2xl text-red-700 text-[18px] flex items-center gap-2">
              <span>⚠️</span> {error}
            </div>
          )}

          {/* ═══════════ MODE: CHOOSE ═══════════ */}
          {mode === "choose" && (
            <div className="space-y-4 stagger">
              <p className="text-[22px] text-kitchen-textLight mb-2">
                איך להוסיף את המתכון?
              </p>

              {[
                {
                  key: "photo",
                  icon: <Camera className="w-8 h-8 text-peach-600" />,
                  grad: "from-pink-50 to-peach-100",
                  title: "העלאת תמונות",
                  desc: "עד 5 צילומי מסך – הבינה תחלץ הכל",
                  badge: (
                    <span className="text-[12px] px-2 py-0.5 bg-peach-100 text-peach-600 rounded-full font-semibold">
                      AI ✨
                    </span>
                  ),
                },
                {
                  key: "link",
                  icon: <Video className="w-8 h-8 text-red-500" />,
                  grad: "from-red-50 to-red-100",
                  title: "סרטון יוטיוב / קישור לאתר",
                  desc: "הדביקי קישור מיוטיוב או מאתר מתכונים",
                  badge: (
                    <span className="text-[12px] px-2 py-0.5 bg-red-100 text-red-500 rounded-full font-semibold">
                      AI ✨
                    </span>
                  ),
                },
                {
                  key: "paste",
                  icon: <ClipboardPaste className="w-8 h-8 text-violet-600" />,
                  grad: "from-violet-50 to-violet-100",
                  title: "הדבקת טקסט",
                  desc: "העתקתם מתכון? הדביקו את הטקסט והבינה תסדר",
                  badge: (
                    <span className="text-[12px] px-2 py-0.5 bg-violet-100 text-violet-600 rounded-full font-semibold">
                      AI ✨
                    </span>
                  ),
                },
                {
                  key: "manual",
                  icon: <PenLine className="w-8 h-8 text-sage-600" />,
                  grad: "from-sage-50 to-sage-100",
                  title: "הזנה ידנית",
                  desc: "כתבי את המתכון בעצמך",
                  badge: null,
                },
              ].map(({ key, icon, grad, title, desc, badge }) => (
                <button
                  key={key}
                  onClick={() => setMode(key as Mode)}
                  className="w-full flex items-center gap-5 p-5 bg-white rounded-2xl border-2 border-vanilla-200 hover:border-peach-300 hover:shadow-lg transition-all active:scale-[0.98]"
                >
                  <div
                    className={`w-16 h-16 min-h-0 rounded-2xl bg-gradient-to-br ${grad} flex items-center justify-center shrink-0`}
                  >
                    {icon}
                  </div>
                  <div className="text-right flex-1">
                    <span className="font-display font-bold text-[22px] text-kitchen-darkBrown flex items-center gap-2">
                      {title} {badge}
                    </span>
                    <span className="text-[16px] text-kitchen-textLight block mt-0.5">
                      {desc}
                    </span>
                  </div>
                  <ChevronLeft className="w-6 h-6 text-kitchen-warmGray shrink-0 rotate-180" />
                </button>
              ))}
            </div>
          )}

          {/* ═══════════ MODE: PHOTO (Multi-Image) ═══════════ */}
          {mode === "photo" && (
            <div className="space-y-5">
              <input
                ref={fileInputRef}
                type="file"
                accept="image/*"
                multiple
                capture="environment"
                onChange={handleFilesSelected}
                className="hidden"
              />

              <p className="text-[20px] text-kitchen-textLight">
                בחרי עד <strong>5 תמונות</strong> — צילומי מסך מפייסבוק, ווצאפ,
                או כל מקור. הבינה המלאכותית תאחד הכל למתכון אחד.
              </p>

              {/* Image preview grid */}
              <div className="grid grid-cols-3 gap-3">
                {selectedImages.map((img, i) => (
                  <div key={i} className="relative aspect-square rounded-2xl overflow-hidden border-2 border-vanilla-300">
                    <img
                      src={img.preview}
                      alt={`תמונה ${i + 1}`}
                      className="w-full h-full object-cover"
                    />
                    <button
                      onClick={() => removeImage(i)}
                      className="absolute top-1 left-1 w-8 h-8 min-h-0 rounded-full bg-red-500/80 text-white flex items-center justify-center"
                    >
                      <X className="w-4 h-4" />
                    </button>
                  </div>
                ))}

                {selectedImages.length < 5 && (
                  <button
                    onClick={() => fileInputRef.current?.click()}
                    className="aspect-square rounded-2xl border-3 border-dashed border-peach-300 hover:border-peach-400 flex flex-col items-center justify-center gap-1 transition-colors bg-white/50 min-h-0"
                  >
                    <ImagePlus className="w-8 h-8 text-peach-400" />
                    <span className="text-[13px] text-kitchen-warmGray">
                      {selectedImages.length === 0 ? "בחרי" : "עוד"}
                    </span>
                  </button>
                )}
              </div>

              {/* Extract button */}
              <button
                onClick={handlePhotoExtract}
                disabled={selectedImages.length === 0 || loading}
                className="w-full py-5 bg-gradient-to-l from-peach-400 to-peach-600 text-white font-display font-bold text-[22px] rounded-2xl disabled:opacity-40 transition-all flex items-center justify-center gap-3"
              >
                {loading ? (
                  <>
                    <Loader2 className="w-7 h-7 animate-spin" />
                    <span>השף החכם קורא...</span>
                  </>
                ) : (
                  <>
                    <Sparkles className="w-6 h-6" />
                    חלצי מתכון מ-{selectedImages.length} תמונות
                  </>
                )}
              </button>
            </div>
          )}

          {/* ═══════════ MODE: LINK ═══════════ */}
          {mode === "link" && (
            <div className="space-y-5">
              <p className="text-[20px] text-kitchen-textLight">
                הדביקי קישור מיוטיוב או מאתר מתכונים:
              </p>

              <div className="flex items-center gap-3 bg-white rounded-2xl border-2 border-vanilla-300 focus-within:border-peach-400 px-4 transition-colors">
                <Link2 className="w-6 h-6 text-kitchen-warmGray shrink-0" />
                <input
                  type="url"
                  value={sourceUrl}
                  onChange={(e) => setSourceUrl(e.target.value)}
                  placeholder="https://www.youtube.com/watch?v=..."
                  dir="ltr"
                  className="flex-1 py-5 text-[20px] outline-none bg-transparent text-left font-body"
                />
              </div>

              {/* Supported sources */}
              <div className="flex flex-wrap gap-2">
                <span className="text-[14px] px-3 py-1.5 bg-red-50 border border-red-200 rounded-full text-red-600 font-medium">
                  ▶️ YouTube ✓
                </span>
                <span className="text-[14px] px-3 py-1.5 bg-sage-50 border border-sage-200 rounded-full text-sage-700 font-medium">
                  🌐 אתרי מתכונים ✓
                </span>
              </div>

              {/* Instagram / TikTok / Facebook tip */}
              <div className="p-4 bg-vanilla-100 border-2 border-vanilla-300 rounded-2xl text-kitchen-textLight text-[17px] leading-relaxed">
                <p className="font-bold text-kitchen-darkBrown mb-1">
                  💡 אינסטגרם, טיקטוק או פייסבוק?
                </p>
                <p>
                  האתרים האלה חוסמים גישה. במקום זה:
                </p>
                <p className="mt-1">
                  📋 <strong>העתיקו את הכיתוב</strong> → חזרו לכאן → <strong>&quot;הדבקת טקסט&quot;</strong>
                </p>
                <p className="mt-1">
                  📸 או <strong>צלמו מסך</strong> → <strong>&quot;העלאת תמונות&quot;</strong>
                </p>
              </div>

              {/* Warning for non-YouTube/non-website URLs */}
              {sourceUrl.trim() &&
                /instagram\.com|tiktok\.com|facebook\.com/i.test(sourceUrl) && (
                  <div className="p-4 bg-red-50 border-2 border-red-200 rounded-2xl text-red-600 text-[17px] flex items-center gap-2">
                    ⚠️ הקישור הזה לא יעבוד. חזרו אחורה ובחרו &quot;הדבקת טקסט&quot; 📋 או &quot;העלאת תמונות&quot; 📸
                  </div>
                )}

              <button
                onClick={handleLinkExtract}
                disabled={!sourceUrl.trim() || loading}
                className="w-full py-5 bg-gradient-to-l from-red-500 to-red-600 text-white font-display font-bold text-[22px] rounded-2xl disabled:opacity-40 transition-all flex items-center justify-center gap-3"
              >
                {loading ? (
                  <>
                    <Loader2 className="w-7 h-7 animate-spin" />
                    <span>השף החכם מנתח...</span>
                  </>
                ) : (
                  <>
                    <Sparkles className="w-6 h-6" />
                    חלצי מתכון
                  </>
                )}
              </button>
            </div>
          )}

          {/* ═══════════ MODE: PASTE TEXT ═══════════ */}
          {mode === "paste" && (
            <div className="space-y-5">
              <p className="text-[20px] text-kitchen-textLight">
                העתקתם מתכון מאינסטגרם, פייסבוק, וואטסאפ או כל מקום אחר?
                הדביקו את הטקסט כאן — השף החכם יסדר הכל:
              </p>

              <textarea
                value={pastedText}
                onChange={(e) => setPastedText(e.target.value)}
                placeholder={"הדביקי כאן את הטקסט שהעתקת...\n\nלמשל:\nעוגת שוקולד פאדג׳\n200 גר שוקולד\n3 ביצים\nממיסים שוקולד..."}
                rows={8}
                className="w-full px-5 py-4 text-[20px] bg-white rounded-2xl border-2 border-vanilla-300 focus:border-violet-400 outline-none font-body resize-none leading-relaxed"
                dir="auto"
              />

              <div className="flex items-center justify-between">
                <span className="text-[15px] text-kitchen-warmGray">
                  {pastedText.trim().length > 0
                    ? `${pastedText.trim().length} תווים`
                    : ""}
                </span>
                {/* Quick paste from clipboard button */}
                <button
                  onClick={async () => {
                    try {
                      const clip = await navigator.clipboard.readText();
                      if (clip) setPastedText(clip);
                    } catch {
                      // Clipboard API not available or denied
                    }
                  }}
                  className="text-[16px] text-violet-600 font-bold flex items-center gap-1.5 hover:text-violet-700 transition-colors"
                  style={{ minHeight: "44px" }}
                >
                  <ClipboardPaste className="w-5 h-5" />
                  הדבק מהלוח
                </button>
              </div>

              {/* Tip */}
              <div className="p-4 bg-violet-50 border-2 border-violet-200 rounded-2xl text-kitchen-textLight text-[17px] leading-relaxed">
                <p className="font-bold text-violet-700 mb-1">💡 טיפ</p>
                <p>
                  ראיתם מתכון באינסטגרם, פייסבוק או טיקטוק? לחצו על הכיתוב
                  מתחת לסרטון, סמנו הכל, העתיקו, וחזרו לכאן להדביק.
                </p>
              </div>

              <button
                onClick={handlePasteExtract}
                disabled={pastedText.trim().length < 10 || loading}
                className="w-full py-5 bg-gradient-to-l from-violet-500 to-violet-600 text-white font-display font-bold text-[22px] rounded-2xl disabled:opacity-40 transition-all flex items-center justify-center gap-3"
              >
                {loading ? (
                  <>
                    <Loader2 className="w-7 h-7 animate-spin" />
                    <span>השף החכם מסדר...</span>
                  </>
                ) : (
                  <>
                    <Sparkles className="w-6 h-6" />
                    סדרי את המתכון
                  </>
                )}
              </button>
            </div>
          )}

          {/* ═══════════ MODE: MANUAL / DRAFT ═══════════ */}
          {(mode === "manual" || mode === "draft") && (
            <div className="space-y-6">
              {mode === "draft" && (
                <div className="p-4 bg-sage-50 border-2 border-sage-200 rounded-2xl text-sage-600 text-[18px] flex items-center gap-3">
                  <Sparkles className="w-6 h-6 shrink-0" />
                  <span>
                    <strong>טיוטה מוכנה!</strong> בדקי שהכל נכון ולחצי{" "}
                    <strong>&quot;אישור ושמירה&quot;</strong>
                  </span>
                </div>
              )}

              {/* Name */}
              <div>
                <label className="block font-display font-bold text-[22px] text-kitchen-darkBrown mb-2">
                  שם המתכון *
                </label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder='למשל: "עוגת שוקולד של סבתא"'
                  className="w-full px-5 py-4 text-[22px] bg-white rounded-2xl border-2 border-vanilla-300 focus:border-peach-400 outline-none font-body"
                />
              </div>

              {/* Prep time */}
              <div>
                <label className="block font-display font-bold text-[22px] text-kitchen-darkBrown mb-2">
                  זמן הכנה
                </label>
                <input
                  type="text"
                  value={prepTime}
                  onChange={(e) => setPrepTime(e.target.value)}
                  placeholder='למשל: "45 דקות", "שעה וחצי"'
                  className="w-full px-5 py-4 text-[20px] bg-white rounded-2xl border-2 border-vanilla-300 focus:border-peach-400 outline-none font-body"
                />
              </div>

              {/* Ingredients */}
              <div>
                <label className="block font-display font-bold text-[22px] text-kitchen-darkBrown mb-2">
                  מרכיבים
                </label>
                <div className="space-y-2">
                  {ingredients.map((ing, i) => (
                    <div key={i} className="flex items-center gap-2">
                      <span className="w-3 h-3 rounded-full bg-peach-300 shrink-0" />
                      <input
                        type="text"
                        value={ing}
                        onChange={(e) =>
                          updateItem(ingredients, setIngredients, i, e.target.value)
                        }
                        placeholder={`מרכיב ${i + 1}`}
                        className="flex-1 px-4 py-3 text-[20px] bg-white rounded-xl border-2 border-vanilla-300 focus:border-peach-400 outline-none font-body"
                      />
                      {ingredients.length > 1 && (
                        <button
                          onClick={() =>
                            removeItem(ingredients, setIngredients, i)
                          }
                          className="w-10 h-10 min-h-0 rounded-xl bg-red-50 hover:bg-red-100 text-red-400 flex items-center justify-center"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  ))}
                </div>
                <button
                  onClick={() => addItem(ingredients, setIngredients)}
                  className="mt-2 text-[18px] text-peach-600 font-semibold hover:text-peach-700 transition-colors min-h-0 h-auto"
                >
                  + הוספת מרכיב
                </button>
              </div>

              {/* Steps */}
              <div>
                <label className="block font-display font-bold text-[22px] text-kitchen-darkBrown mb-2">
                  שלבי הכנה
                </label>
                <div className="space-y-2">
                  {steps.map((step, i) => (
                    <div key={i} className="flex items-start gap-2">
                      <span className="w-9 h-9 min-h-0 shrink-0 rounded-xl bg-sage-100 text-sage-600 flex items-center justify-center font-display font-bold text-[16px] mt-1">
                        {i + 1}
                      </span>
                      <textarea
                        value={step}
                        onChange={(e) =>
                          updateItem(steps, setSteps, i, e.target.value)
                        }
                        placeholder={`שלב ${i + 1}`}
                        rows={2}
                        className="flex-1 px-4 py-3 text-[20px] bg-white rounded-xl border-2 border-vanilla-300 focus:border-peach-400 outline-none resize-none font-body"
                      />
                      {steps.length > 1 && (
                        <button
                          onClick={() => removeItem(steps, setSteps, i)}
                          className="w-10 h-10 min-h-0 rounded-xl bg-red-50 hover:bg-red-100 text-red-400 flex items-center justify-center mt-1"
                        >
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </div>
                  ))}
                </div>
                <button
                  onClick={() => addItem(steps, setSteps)}
                  className="mt-2 text-[18px] text-sage-600 font-semibold hover:text-sage-700 transition-colors min-h-0 h-auto"
                >
                  + הוספת שלב
                </button>
              </div>

              {/* ═══ MULTI-TAG CATEGORIES ═══ */}
              <div>
                <label className="block font-display font-bold text-[22px] text-kitchen-darkBrown mb-2">
                  תיקיות (ניתן לבחור כמה)
                </label>
                <div className="flex flex-wrap gap-2">
                  {categories.map((cat) => (
                    <button
                      key={cat.id}
                      onClick={() => toggleCategory(cat.id)}
                      className={`px-4 py-3 min-h-0 rounded-xl text-[18px] font-medium transition-all border-2 ${
                        selectedCategoryIds.includes(cat.id)
                          ? "bg-sage-500 text-white border-sage-500 shadow-md shadow-sage-300/30"
                          : "bg-white border-vanilla-300 text-kitchen-textLight hover:border-sage-300"
                      }`}
                    >
                      {cat.emoji} {cat.name}
                    </button>
                  ))}

                  {/* Create on the fly */}
                  <button
                    onClick={() => setShowNewCategory(!showNewCategory)}
                    className="px-4 py-3 min-h-0 rounded-xl text-[18px] font-bold text-peach-600 bg-peach-50 border-2 border-dashed border-peach-300 hover:bg-peach-100 transition-colors"
                  >
                    <Plus className="w-4 h-4 inline -mt-0.5" /> תיקייה חדשה
                  </button>
                </div>

                {/* Inline new category form */}
                {showNewCategory && (
                  <div className="mt-3 p-4 bg-vanilla-50 border-2 border-vanilla-200 rounded-2xl space-y-3 animate-fade-in-up">
                    <div className="flex flex-wrap gap-1.5">
                      {EMOJI_LIST.map((e) => (
                        <button
                          key={e}
                          onClick={() => setNewCatEmoji(e)}
                          className={`w-10 h-10 min-h-0 rounded-lg text-[22px] flex items-center justify-center transition-all ${
                            newCatEmoji === e
                              ? "bg-peach-200 scale-110 ring-2 ring-peach-400"
                              : "bg-white hover:bg-vanilla-100"
                          }`}
                        >
                          {e}
                        </button>
                      ))}
                    </div>
                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={newCatName}
                        onChange={(e) => setNewCatName(e.target.value)}
                        placeholder='למשל: "פסח", "דיאטה"'
                        className="flex-1 px-4 py-3 text-[18px] bg-white rounded-xl border-2 border-vanilla-300 focus:border-peach-400 outline-none"
                        onKeyDown={(e) =>
                          e.key === "Enter" && handleCreateCategory()
                        }
                      />
                      <button
                        onClick={handleCreateCategory}
                        disabled={savingCat || !newCatName.trim()}
                        className="px-5 py-3 min-h-0 bg-sage-500 text-white rounded-xl font-bold disabled:opacity-40 flex items-center gap-1"
                      >
                        {savingCat ? (
                          <Loader2 className="w-5 h-5 animate-spin" />
                        ) : (
                          <Check className="w-5 h-5" />
                        )}
                      </button>
                    </div>
                  </div>
                )}
              </div>

              {/* Notes */}
              <div>
                <label className="block font-display font-bold text-[22px] text-kitchen-darkBrown mb-2">
                  הערות (לא חובה)
                </label>
                <textarea
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="טיפים, וריאציות, מי הביא את המתכון..."
                  rows={3}
                  className="w-full px-5 py-4 text-[20px] bg-white rounded-2xl border-2 border-vanilla-300 focus:border-peach-400 outline-none resize-none font-body"
                />
              </div>

              {/* Action buttons */}
              <div className="flex gap-3 pt-2 pb-6">
                <button
                  onClick={() => (mode === "draft" ? setMode("choose") : onClose())}
                  className="flex-1 py-5 bg-vanilla-200 hover:bg-vanilla-300 text-kitchen-brown font-display font-bold text-[22px] rounded-2xl transition-colors"
                >
                  {mode === "draft" ? "חזרה" : "ביטול"}
                </button>
                <button
                  onClick={handleSave}
                  disabled={loading || !name.trim()}
                  className="flex-[2] py-5 bg-gradient-to-l from-sage-400 to-sage-600 hover:from-sage-500 hover:to-sage-700 text-white font-display font-bold text-[22px] rounded-2xl transition-all disabled:opacity-40 flex items-center justify-center gap-3"
                >
                  {loading ? (
                    <Loader2 className="w-7 h-7 animate-spin" />
                  ) : (
                    <>
                      <Check className="w-7 h-7" />
                      {mode === "draft" ? "אישור ושמירה" : "שמירת מתכון"}
                    </>
                  )}
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.readAsDataURL(file);
    reader.onload = () => resolve((reader.result as string).split(",")[1]);
    reader.onerror = reject;
  });
}