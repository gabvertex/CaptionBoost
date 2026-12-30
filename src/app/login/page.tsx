"use client";

import { Suspense, useEffect, useState } from "react";
import { useRouter, useSearchParams } from "next/navigation";
import Image from "next/image";
import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { createBrowserSupabase } from "@/lib/supabase-browser";
import { authErrorKey } from "@/lib/auth-errors";
import { signInWithGoogle } from "@/lib/google-sign-in";
import { safeNextPath } from "@/lib/safe-next-path";
import { useLanguage } from "@/contexts/LanguageContext";

const callbackPath = () =>
  safeNextPath(new URLSearchParams(window.location.search).get("callbackUrl"));

function LoginForm() {
  const { t } = useLanguage();
  const router = useRouter();
  const params = useSearchParams();
  const oauthFailed = params.get("error") === "oauth";
  const startGoogle = params.get("google") === "1";
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState(
    oauthFailed ? "oauthFailedRetry" : ""
  );
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    setError("");
    setLoading(true);

    try {
      const supabase = createBrowserSupabase();
      const { error } = await supabase.auth.signInWithPassword({
        email,
        password,
      });

      if (error) {
        setError(authErrorKey(error));
      } else {
        router.push(callbackPath());
        router.refresh();
      }
    } catch {
      setError("genericError");
    } finally {
      setLoading(false);
    }
  };

  const handleGoogleSignIn = async () => {
    const message = await signInWithGoogle(callbackPath());
    if (message) setError(message);
  };

  // "Accedi con Google" nell'estensione apre questa pagina con ?google=1
  useEffect(() => {
    if (!startGoogle) return;
    signInWithGoogle(callbackPath()).then((message) => {
      if (message) setError(message);
    });
  }, [startGoogle]);

  return (
    <div className="min-h-screen bg-white flex flex-col">
      <div className="px-4 sm:px-6 lg:px-8 py-4 sm:py-6">
        <Link
          href="/"
          className="inline-flex items-center gap-2 text-sm font-medium text-slate-500 hover:text-primary transition-colors"
        >
          <ArrowLeft className="w-4 h-4" />
          {t("backHome")}
        </Link>
      </div>

      <div className="flex-1 flex items-center justify-center px-4 pb-12">
        <div className="max-w-md w-full bg-white rounded-2xl border border-slate-100 shadow-sm p-8">
          <div className="text-center mb-8">
            <h1 className="text-3xl font-bold text-slate-900">{t("welcomeBack")}</h1>
            <p className="text-slate-500 mt-2">{t("signInAccount")}</p>
          </div>

          {error && (
            <div role="alert" className="mb-6 p-3 bg-rose-50 border border-rose-200 text-rose-700 rounded-xl text-sm">
              {t(error)}
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            <div>
              <label htmlFor="email" className="block text-sm font-medium text-slate-700 mb-1">
                {t("email")}
              </label>
              <input
                id="email"
                autoComplete="email"
                type="email"
                value={email}
                onChange={(e: React.ChangeEvent<HTMLInputElement>) => setEmail(e.target.value)}
                required
                className="w-full px-4 py-3 border border-slate-200 rounded-xl focus:ring-2 focus:ring-primary/30 focus:border-primary outline-none transition text-slate-900 placeholder-slate-400 bg-white"
                placeholder="nome@esempio.it"
              />
            </div>

            <div>
              <label htmlFor="password" className="block text-sm font-medium text-slate-700 mb-1">
                {t("passwordLabel")}
              </label>
              <input
                id="password"
                autoComplete="current-password"
                type="password"
                value={password}
                onChange={(e: React.ChangeEvent<HTMLInputElement>) => setPassword(e.target.value)}
                required
                className="w-full px-4 py-3 border border-slate-200 rounded-xl focus:ring-2 focus:ring-primary/30 focus:border-primary outline-none transition text-slate-900 placeholder-slate-400 bg-white"
                placeholder="••••••••"
              />
            </div>

            <div className="text-right">
              <Link
                href="/forgot-password"
                className="text-sm text-primary hover:text-primary font-medium transition-colors"
              >
                {t("forgotPassword")}
              </Link>
            </div>

            <button
              type="submit"
              disabled={loading}
              className="w-full py-3 bg-primary hover:bg-primary text-white rounded-xl font-bold transition-all shadow-lg shadow-primary/25 hover:shadow-primary/40 disabled:opacity-60 text-sm sm:text-base"
            >
              {loading ? t("signingIn") : t("signInBtn")}
            </button>
          </form>

          <div className="mt-6">
              <div className="relative">
                <div className="absolute inset-0 flex items-center">
                  <div className="w-full border-t border-slate-200" />
                </div>
                <div className="relative flex justify-center text-sm">
                  <span className="px-2 bg-white text-slate-400">{t("orContinueWith")}</span>
                </div>
              </div>

              <button
                onClick={handleGoogleSignIn}
                className="mt-4 w-full inline-flex items-center justify-center gap-3 px-4 py-3 border border-slate-200 rounded-xl hover:bg-slate-50 hover:border-slate-300 transition-all font-medium text-slate-700 text-sm sm:text-base"
              >
                <Image src="https://www.gstatic.com/firebasejs/ui/2.0.0/images/auth/google.svg" alt="" width={20} height={20} className="w-5 h-5" unoptimized />
                {t("signInGoogle")}
              </button>
            </div>

          <p className="mt-6 text-center text-sm text-slate-500">
            {t("dontHaveAccount")}{" "}
            <Link href="/signup" className="font-medium text-primary hover:text-primary transition-colors">
              {t("signUpLink")}
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
}

export default function LoginPage() {
  return (
    <Suspense>
      <LoginForm />
    </Suspense>
  );
}
