// app/page.tsx
"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Plus,
  Search,
  ChefHat,
  LogOut,
  Settings,
  Clock,
  Sparkles,
  X,
} from "lucide-react";
import { createClient } from "@/lib/supabase";
import type { Recipe, Category } from "@/types";
import AddRecipeModal from "@/components/AddRecipeModal";
import RecipeDetail from "@/components/RecipeDetail";
import CategoryManager from "@/components/CategoryManager";
import AuthScreen from "@/components/AuthScreen";

export default function Home() {
  const supabase = createClient();

  const [user, setUser] = useState<any>(null);
  const [authLoading, setAuthLoading] = useState(true);
  const [recipes, setRecipes] = useState<Recipe[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [recipeCategoryMap, setRecipeCategoryMap] = useState<
    Record<string, string[]>
  >({});
  const [loading, setLoading] = useState(true);

  const [search, setSearch] = useState("");
  const [activeCategoryId, setActiveCategoryId] = useState<string | null>(null);
  const [showAddModal, setShowAddModal] = useState(false);
  const [selectedRecipe, setSelectedRecipe] = useState<Recipe | null>(null);
  const [showCategories, setShowCategories] = useState(false);

  // ═══ AUTH ═══
  useEffect(() => {
    const init = async () => {
      const {
        data: { session },
      } = await supabase.auth.getSession();
      setUser(session?.user ?? null);
      setAuthLoading(false);
    };
    init();
    const {
      data: { subscription },
    } = supabase.auth.onAuthStateChange((_e, session) => {
      setUser(session?.user ?? null);
    });
    return () => subscription.unsubscribe();
  }, []);

  // ═══ DATA FETCHING ═══
  const fetchData = useCallback(async () => {
    if (!user) return;
    setLoading(true);

    const [recipesRes, catsRes, rcRes] = await Promise.all([
      supabase
        .from("recipes")
        .select("*")
        .eq("user_id", user.id)
        .order("created_at", { ascending: false }),
      supabase
        .from("categories")
        .select("*")
        .eq("user_id", user.id)
        .order("name"),
      supabase
        .from("recipe_categories")
        .select("recipe_id, category_id"),
    ]);

    if (recipesRes.data) setRecipes(recipesRes.data);
    if (catsRes.data) setCategories(catsRes.data);

    // Build map: recipe_id → [category_ids]
    if (rcRes.data) {
      const map: Record<string, string[]> = {};
      for (const row of rcRes.data) {
        if (!map[row.recipe_id]) map[row.recipe_id] = [];
        map[row.recipe_id].push(row.category_id);
      }
      setRecipeCategoryMap(map);
    }

    setLoading(false);
  }, [user]);

  useEffect(() => {
    fetchData();
  }, [fetchData]);

  // ═══ CATEGORY COUNTS ═══
  const categoryCounts = useMemo(() => {
    const counts: Record<string, number> = {};
    for (const catIds of Object.values(recipeCategoryMap)) {
      for (const cid of catIds) {
        counts[cid] = (counts[cid] || 0) + 1;
      }
    }
    return counts;
  }, [recipeCategoryMap]);

  // ═══ FILTERED RECIPES ═══
  const filtered = useMemo(() => {
    return recipes.filter((r) => {
      const q = search.trim().toLowerCase();
      const matchSearch =
        !q ||
        r.name.toLowerCase().includes(q) ||
        r.ingredients.some((i) => i.toLowerCase().includes(q)) ||
        (r.prep_time && r.prep_time.toLowerCase().includes(q));
      const matchCat =
        !activeCategoryId ||
        (recipeCategoryMap[r.id] || []).includes(activeCategoryId);
      return matchSearch && matchCat;
    });
  }, [recipes, search, activeCategoryId, recipeCategoryMap]);

  // ═══ GET CATEGORIES FOR A RECIPE ═══
  const getCatsForRecipe = (recipeId: string) => {
    const ids = recipeCategoryMap[recipeId] || [];
    return categories.filter((c) => ids.includes(c.id));
  };

  const handleSignOut = async () => {
    await supabase.auth.signOut();
    setUser(null);
    setRecipes([]);
    setCategories([]);
  };

  // ═══ LOADING / AUTH SCREEN ═══
  if (authLoading) {
    return (
      <div className="min-h-dvh flex items-center justify-center bg-[#FFF8F0]">
        <div className="text-center animate-fade-in-up">
          <div className="text-[72px] animate-float">🍰</div>
          <p className="text-[22px] text-kitchen-textLight mt-4">...טוען</p>
        </div>
      </div>
    );
  }

  if (!user) return <AuthScreen />;

  const activeCat = categories.find((c) => c.id === activeCategoryId);

  return (
    <div className="min-h-dvh pb-36 relative z-10">
      {/* ═══════════════ HEADER ═══════════════ */}
      <header className="sticky top-0 z-30 bg-[#FFF8F0]/92 backdrop-blur-lg border-b-2 border-peach-200/60">
        <div className="max-w-2xl mx-auto px-5 py-4 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-peach-400 via-peach-500 to-peach-600 flex items-center justify-center shadow-xl shadow-peach-400/30">
              <ChefHat className="w-8 h-8 text-white" />
            </div>
            <div>
              <h1 className="font-display font-extrabold text-[26px] text-kitchen-darkBrown leading-none">
                הכספת שלי
              </h1>
              <p className="text-[15px] text-kitchen-warmGray mt-0.5">
                {recipes.length > 0
                  ? `${recipes.length} מתכונים שמורים`
                  : "בואי נתחיל לאסוף מתכונים!"}
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={() => setShowCategories(true)}
              className="w-14 h-14 rounded-2xl bg-sage-100 hover:bg-sage-200 transition-colors flex items-center justify-center"
              aria-label="ניהול קטגוריות"
            >
              <Settings className="w-6 h-6 text-sage-600" />
            </button>
            <button
              onClick={handleSignOut}
              className="w-14 h-14 rounded-2xl bg-vanilla-200 hover:bg-vanilla-300 transition-colors flex items-center justify-center"
              aria-label="יציאה"
            >
              <LogOut className="w-6 h-6 text-kitchen-brown" />
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-2xl mx-auto px-5 pt-5">
        {/* ═══════════════ GIANT SEARCH BAR ═══════════════ */}
        <div className="relative mb-6 animate-fade-in-down">
          <Search className="absolute right-5 top-1/2 -translate-y-1/2 w-7 h-7 text-kitchen-warmGray/60 pointer-events-none" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="חפשי מתכון לפי שם, מרכיב או זמן..."
            className="w-full pr-16 pl-6 py-5 text-[22px] bg-white rounded-3xl border-2 border-vanilla-300 focus:border-peach-400 focus:shadow-lg focus:shadow-peach-200/30 outline-none transition-all placeholder:text-kitchen-warmGray/50 font-body"
          />
          {search && (
            <button
              onClick={() => setSearch("")}
              className="absolute left-4 top-1/2 -translate-y-1/2 w-10 h-10 min-h-0 rounded-full bg-vanilla-200 hover:bg-vanilla-300 flex items-center justify-center transition-colors"
            >
              <X className="w-5 h-5 text-kitchen-brown" />
            </button>
          )}
        </div>

        {/* ═══════════════ MASSIVE "+" BUTTON ═══════════════ */}
        <button
          onClick={() => setShowAddModal(true)}
          className="w-full mb-7 py-6 bg-gradient-to-l from-peach-400 via-peach-500 to-peach-600 hover:from-peach-500 hover:via-peach-600 hover:to-peach-600 text-white rounded-3xl shadow-xl shadow-peach-400/30 hover:shadow-2xl hover:shadow-peach-500/40 transition-all duration-200 active:scale-[0.98] flex items-center justify-center gap-4 animate-fade-in-up group"
        >
          <div className="w-14 h-14 min-h-0 rounded-2xl bg-white/20 flex items-center justify-center group-hover:rotate-90 transition-transform duration-300">
            <Plus className="w-8 h-8" />
          </div>
          <span className="font-display font-extrabold text-[26px]">
            הוסף מתכון חדש
          </span>
        </button>

        {/* ═══════════════ CATEGORY FILTER CHIP ═══════════════ */}
        {activeCat && (
          <div className="mb-5 animate-fade-in flex items-center gap-3 bg-sage-50 border-2 border-sage-200 rounded-2xl px-5 py-3">
            <span className="text-[28px]">{activeCat.emoji}</span>
            <span className="font-display font-bold text-[22px] text-sage-600 flex-1">
              {activeCat.name}
            </span>
            <button
              onClick={() => setActiveCategoryId(null)}
              className="w-10 h-10 min-h-0 rounded-xl bg-sage-200 hover:bg-sage-300 flex items-center justify-center transition-colors"
            >
              <X className="w-5 h-5 text-sage-600" />
            </button>
          </div>
        )}

        {/* ═══════════════ THE KITCHEN SHELF ═══════════════ */}
        {!search && !activeCategoryId && categories.length > 0 && (
          <div className="mb-7">
            <div className="flex items-center justify-between mb-4">
              <h2 className="font-display font-bold text-[24px] text-kitchen-darkBrown flex items-center gap-2">
                <span className="text-[28px]">📚</span>
                המדף שלי
              </h2>
              <button
                onClick={() => setShowCategories(true)}
                className="text-[17px] text-peach-600 font-semibold hover:text-peach-700 transition-colors min-h-0 h-auto"
              >
                ניהול →
              </button>
            </div>
            <div className="grid grid-cols-2 gap-3 stagger">
              {categories.map((cat) => (
                <button
                  key={cat.id}
                  onClick={() => setActiveCategoryId(cat.id)}
                  className="bg-white rounded-3xl border-2 border-vanilla-200 hover:border-sage-300 hover:shadow-lg hover:shadow-sage-100/50 p-5 text-center transition-all duration-200 active:scale-[0.97] group"
                >
                  <div className="text-[44px] mb-2 group-hover:animate-wiggle">
                    {cat.emoji}
                  </div>
                  <p className="font-display font-bold text-[20px] text-kitchen-darkBrown leading-tight">
                    {cat.name}
                  </p>
                  <p className="text-[16px] text-kitchen-warmGray mt-1">
                    {categoryCounts[cat.id] || 0} מתכונים
                  </p>
                </button>
              ))}
            </div>
          </div>
        )}

        {/* ═══════════════ RECIPE LIST ═══════════════ */}
        {loading ? (
          <div className="space-y-4 mt-2">
            {[1, 2, 3].map((i) => (
              <div key={i} className="skeleton h-28 w-full" />
            ))}
          </div>
        ) : filtered.length === 0 ? (
          <div className="text-center py-14 animate-fade-in-up">
            <div className="text-[72px] mb-3">
              {recipes.length === 0 ? "👩‍🍳" : "🔍"}
            </div>
            <p className="font-display font-bold text-[26px] text-kitchen-darkBrown mb-2">
              {recipes.length === 0 ? "!הכספת ריקה" : "לא נמצאו תוצאות"}
            </p>
            <p className="text-[22px] text-kitchen-textLight leading-relaxed">
              {recipes.length === 0
                ? 'לחצי על "הוסף מתכון חדש" למעלה כדי להתחיל ✨'
                : "נסי לחפש משהו אחר"}
            </p>
          </div>
        ) : (
          <div>
            {(search || activeCategoryId) && (
              <p className="text-[17px] text-kitchen-warmGray mb-3">
                {filtered.length} תוצאות
              </p>
            )}
            {!search && !activeCategoryId && recipes.length > 0 && (
              <h2 className="font-display font-bold text-[24px] text-kitchen-darkBrown mb-4 flex items-center gap-2">
                <Clock className="w-6 h-6 text-peach-500" />
                נוספו לאחרונה
              </h2>
            )}
            <div className="space-y-3 stagger">
              {filtered.map((recipe) => {
                const cats = getCatsForRecipe(recipe.id);
                return (
                  <button
                    key={recipe.id}
                    onClick={() =>
                      setSelectedRecipe({
                        ...recipe,
                        category_ids: recipeCategoryMap[recipe.id] || [],
                      })
                    }
                    className="w-full text-right bg-white rounded-3xl p-5 border-2 border-vanilla-200 hover:border-peach-300 hover:shadow-lg hover:shadow-peach-100/40 transition-all duration-200 active:scale-[0.98] group"
                  >
                    <div className="flex items-start gap-4">
                      <div className="w-16 h-16 min-h-0 shrink-0 rounded-2xl bg-gradient-to-br from-peach-50 to-vanilla-200 flex items-center justify-center text-[32px] group-hover:scale-110 transition-transform">
                        {cats[0]?.emoji || "🍽️"}
                      </div>
                      <div className="flex-1 min-w-0">
                        <h3 className="font-display font-bold text-[22px] text-kitchen-darkBrown truncate">
                          {recipe.name}
                        </h3>
                        <p className="text-[16px] text-kitchen-textLight mt-1 truncate">
                          {recipe.ingredients.slice(0, 3).join(", ")}
                          {recipe.ingredients.length > 3 && "..."}
                        </p>
                        <div className="flex items-center gap-2 mt-2 flex-wrap">
                          {cats.slice(0, 2).map((c) => (
                            <span
                              key={c.id}
                              className="text-[13px] px-3 py-1 bg-sage-50 border border-sage-200 rounded-full text-sage-600 whitespace-nowrap"
                            >
                              {c.emoji} {c.name}
                            </span>
                          ))}
                          {cats.length > 2 && (
                            <span className="text-[13px] px-2 py-1 text-kitchen-warmGray">
                              +{cats.length - 2}
                            </span>
                          )}
                          {recipe.prep_time && (
                            <span className="text-[13px] text-kitchen-warmGray flex items-center gap-1 mr-auto">
                              <Clock className="w-3.5 h-3.5" />
                              {recipe.prep_time}
                            </span>
                          )}
                        </div>
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </main>

      {/* ═══ MODALS ═══ */}
      {showAddModal && (
        <AddRecipeModal
          categories={categories}
          onClose={() => setShowAddModal(false)}
          onSaved={() => {
            setShowAddModal(false);
            fetchData();
          }}
          onCategoryCreated={fetchData}
        />
      )}
      {selectedRecipe && (
        <RecipeDetail
          recipe={selectedRecipe}
          categories={categories}
          recipeCategoryIds={recipeCategoryMap[selectedRecipe.id] || []}
          onClose={() => setSelectedRecipe(null)}
          onDeleted={() => {
            setSelectedRecipe(null);
            fetchData();
          }}
        />
      )}
      {showCategories && (
        <CategoryManager
          categories={categories}
          categoryCounts={categoryCounts}
          onClose={() => setShowCategories(false)}
          onUpdated={fetchData}
        />
      )}
    </div>
  );
}
