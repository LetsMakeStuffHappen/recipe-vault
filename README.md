# 🍰 הכספת של המתכונים — Recipe Vault v2

A warm, senior-friendly Hebrew recipe app. Multi-image AI extraction, multi-tag categories, full-screen delete protection, and PWA-ready for Android home screens.

---

## 🚀 Quick Start

```bash
npm install
cp .env.local.example .env.local   # fill in your keys
npm run dev
```

---

## 🗄️ Supabase Setup

### 1. Create a project at [supabase.com](https://supabase.com)

Copy **Project URL** and **anon key** from **Settings → API** into `.env.local`.

### 2. Enable Google Auth

- Dashboard → **Authentication → Providers → Google** → Enable
- Create OAuth creds at [Google Cloud Console](https://console.cloud.google.com/apis/credentials)
- Redirect URI: `https://YOUR_PROJECT.supabase.co/auth/v1/callback`

### 3. Run this SQL in the SQL Editor

```sql
-- ═══════════════════════════════════════════
-- RECIPE VAULT v2 — Full Schema
-- Supports multi-tagging via junction table
-- ═══════════════════════════════════════════

create extension if not exists "uuid-ossp";

-- ═══ CATEGORIES ═══
create table public.categories (
  id          uuid primary key default uuid_generate_v4(),
  user_id     uuid not null references auth.users(id) on delete cascade,
  name        text not null,
  emoji       text not null default '🍽️',
  created_at  timestamptz not null default now()
);

create index idx_categories_user on public.categories(user_id);

-- ═══ RECIPES ═══
create table public.recipes (
  id           uuid primary key default uuid_generate_v4(),
  user_id      uuid not null references auth.users(id) on delete cascade,
  name         text not null,
  ingredients  text[] not null default '{}',
  steps        text[] not null default '{}',
  prep_time    text,
  image_url    text,
  source_url   text,
  notes        text,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

create index idx_recipes_user on public.recipes(user_id);
create index idx_recipes_date on public.recipes(created_at desc);

-- Auto-update updated_at
create or replace function update_updated_at()
returns trigger as $$
begin new.updated_at = now(); return new; end;
$$ language plpgsql;

create trigger recipes_updated_at
  before update on public.recipes
  for each row execute function update_updated_at();

-- ═══ JUNCTION: recipe ↔ categories (multi-tag) ═══
create table public.recipe_categories (
  recipe_id   uuid not null references public.recipes(id) on delete cascade,
  category_id uuid not null references public.categories(id) on delete cascade,
  primary key (recipe_id, category_id)
);

create index idx_rc_recipe on public.recipe_categories(recipe_id);
create index idx_rc_category on public.recipe_categories(category_id);

-- ═══ ROW LEVEL SECURITY ═══

alter table public.categories enable row level security;
alter table public.recipes enable row level security;
alter table public.recipe_categories enable row level security;

-- Categories
create policy "Own categories: select" on public.categories
  for select using (auth.uid() = user_id);
create policy "Own categories: insert" on public.categories
  for insert with check (auth.uid() = user_id);
create policy "Own categories: update" on public.categories
  for update using (auth.uid() = user_id);
create policy "Own categories: delete" on public.categories
  for delete using (auth.uid() = user_id);

-- Recipes
create policy "Own recipes: select" on public.recipes
  for select using (auth.uid() = user_id);
create policy "Own recipes: insert" on public.recipes
  for insert with check (auth.uid() = user_id);
create policy "Own recipes: update" on public.recipes
  for update using (auth.uid() = user_id);
create policy "Own recipes: delete" on public.recipes
  for delete using (auth.uid() = user_id);

-- Recipe-Categories junction (user owns the recipe)
create policy "Own recipe_categories: select" on public.recipe_categories
  for select using (
    exists (select 1 from public.recipes where id = recipe_id and user_id = auth.uid())
  );
create policy "Own recipe_categories: insert" on public.recipe_categories
  for insert with check (
    exists (select 1 from public.recipes where id = recipe_id and user_id = auth.uid())
  );
create policy "Own recipe_categories: delete" on public.recipe_categories
  for delete using (
    exists (select 1 from public.recipes where id = recipe_id and user_id = auth.uid())
  );
```

### 4. Get a Gemini API Key

[Google AI Studio](https://aistudio.google.com/apikey) → Create key → paste into `.env.local`

---

## 📁 Project Structure

```
recipe-vault/
├── app/
│   ├── api/
│   │   ├── extract/route.ts         # Multi-image → Gemini → recipe
│   │   └── extract-link/route.ts    # URL/video → Gemini → recipe
│   ├── auth/callback/route.ts       # OAuth redirect
│   ├── globals.css                   # Theme, RTL, animations
│   ├── layout.tsx                    # Root layout
│   └── page.tsx                      # Home: search + shelf + recipes
├── components/
│   ├── AddRecipeModal.tsx            # 3-way add + draft + on-the-fly categories
│   ├── AuthScreen.tsx                # Google sign-in
│   ├── CategoryManager.tsx           # CRUD categories
│   └── RecipeDetail.tsx              # Full view + share + delete
├── lib/supabase.ts                   # Browser client
├── types/index.ts                    # TypeScript types
├── middleware.ts                     # Session refresh
├── public/manifest.json              # PWA manifest
└── tailwind.config.js                # Kitchen theme
```

---

## 🎨 Key Design Decisions

| Feature | Implementation |
|---------|---------------|
| Senior-friendly | Min 22px fonts, 60px touch targets, high contrast |
| Hebrew RTL | Full RTL via `dir="rtl"` + Tailwind |
| Multi-tagging | Junction table `recipe_categories` |
| AI extraction | Gemini 1.5 Flash with anti-hallucination prompt |
| Multi-image | Up to 5 photos merged into one recipe |
| Draft flow | AI output shown as editable draft before save |
| Delete safety | Full-screen confirmation with huge Red/Green buttons |
| PWA ready | manifest.json + standalone display for Add to Home Screen |

---

## 🚢 Deploy

```bash
npx vercel
```

Set env vars in Vercel dashboard. Add your Vercel URL to Google OAuth redirect URIs.

---

Built with ❤️ for the family
