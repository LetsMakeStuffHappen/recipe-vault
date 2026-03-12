// components/AuthScreen.tsx
"use client";

import { useState } from "react";
import { ChefHat, Sparkles, Shield, Users } from "lucide-react";
import { createClient } from "@/lib/supabase";

export default function AuthScreen() {
  const supabase = createClient();
  const [loading, setLoading] = useState(false);

  const handleGoogleSignIn = async () => {
    setLoading(true);
    await supabase.auth.signInWithOAuth({
      provider: "google",
      options: { redirectTo: `${window.location.origin}/auth/callback` },
    });
  };

  return (
    <div className="min-h-dvh flex flex-col items-center justify-center px-6 bg-[#FFF8F0] relative overflow-hidden">
      {/* Decorative blobs */}
      <div className="absolute top-16 right-8 w-36 h-36 bg-peach-200/30 rounded-full blur-3xl" />
      <div className="absolute bottom-24 left-6 w-44 h-44 bg-sage-200/30 rounded-full blur-3xl" />
      <div className="absolute top-1/3 left-16 w-28 h-28 bg-vanilla-300/40 rounded-full blur-2xl" />

      <div className="relative z-10 text-center max-w-sm w-full">
        {/* Logo */}
        <div className="mx-auto w-28 h-28 rounded-[32px] bg-gradient-to-br from-peach-400 via-peach-500 to-peach-600 flex items-center justify-center shadow-2xl shadow-peach-400/40 mb-8 animate-fade-in-up">
          <ChefHat className="w-16 h-16 text-white" />
        </div>

        <h1
          className="font-display font-extrabold text-[38px] text-kitchen-darkBrown mb-3 leading-tight animate-fade-in-up"
          style={{ animationDelay: "0.1s" }}
        >
          הכספת של המתכונים
        </h1>
        <p
          className="text-[22px] text-kitchen-textLight mb-10 leading-relaxed animate-fade-in-up"
          style={{ animationDelay: "0.2s" }}
        >
          כל המתכונים של המשפחה
          <br />
          במקום אחד חם ונעים{" "}
          <Sparkles className="w-5 h-5 text-peach-400 inline" />
        </p>

        {/* Google Sign-In — GIANT */}
        <button
          onClick={handleGoogleSignIn}
          disabled={loading}
          className="w-full flex items-center justify-center gap-4 bg-white hover:bg-vanilla-50 text-kitchen-darkBrown font-display font-bold text-[24px] py-6 px-8 rounded-3xl border-2 border-vanilla-300 hover:border-peach-300 shadow-xl shadow-vanilla-300/40 hover:shadow-peach-200/40 transition-all duration-200 active:scale-[0.98] disabled:opacity-60 animate-fade-in-up"
          style={{ animationDelay: "0.3s" }}
        >
          {loading ? (
            <div className="w-8 h-8 border-[3px] border-kitchen-brown/20 border-t-kitchen-brown rounded-full animate-spin" />
          ) : (
            <>
              <svg className="w-8 h-8 shrink-0" viewBox="0 0 48 48">
                <path
                  fill="#EA4335"
                  d="M24 9.5c3.54 0 6.71 1.22 9.21 3.6l6.85-6.85C35.9 2.38 30.47 0 24 0 14.62 0 6.51 5.38 2.56 13.22l7.98 6.19C12.43 13.72 17.74 9.5 24 9.5z"
                />
                <path
                  fill="#4285F4"
                  d="M46.98 24.55c0-1.57-.15-3.09-.38-4.55H24v9.02h12.94c-.58 2.96-2.26 5.48-4.78 7.18l7.73 6c4.51-4.18 7.09-10.36 7.09-17.65z"
                />
                <path
                  fill="#FBBC05"
                  d="M10.53 28.59c-.48-1.45-.76-2.99-.76-4.59s.27-3.14.76-4.59l-7.98-6.19C.92 16.46 0 20.12 0 24c0 3.88.92 7.54 2.56 10.78l7.97-6.19z"
                />
                <path
                  fill="#34A853"
                  d="M24 48c6.48 0 11.93-2.13 15.89-5.81l-7.73-6c-2.15 1.45-4.92 2.3-8.16 2.3-6.26 0-11.57-4.22-13.47-9.91l-7.98 6.19C6.51 42.62 14.62 48 24 48z"
                />
              </svg>
              התחבר עם גוגל
            </>
          )}
        </button>

        {/* Trust badges */}
        <div
          className="mt-8 flex items-center justify-center gap-6 animate-fade-in-up"
          style={{ animationDelay: "0.4s" }}
        >
          <div className="flex items-center gap-2 text-[15px] text-kitchen-warmGray">
            <Shield className="w-4 h-4 text-sage-400" />
            פרטי ומאובטח
          </div>
          <div className="flex items-center gap-2 text-[15px] text-kitchen-warmGray">
            <Users className="w-4 h-4 text-sage-400" />
            לכל המשפחה
          </div>
        </div>
      </div>
    </div>
  );
}
