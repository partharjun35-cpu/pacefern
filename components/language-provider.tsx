"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import { useRouter } from "next/navigation";
import { DEFAULT_LANG, isLang, LANG_COOKIE, LANG_STORAGE, t, type Lang } from "@/lib/i18n";

type Ctx = {
  lang: Lang;
  setLang: (l: Lang) => void;
  t: (key: string) => string;
};

const LanguageContext = createContext<Ctx>({
  lang: DEFAULT_LANG,
  setLang: () => {},
  t: (k) => k,
});

export function LanguageProvider({ children, initial }: { children: ReactNode; initial?: Lang }) {
  const router = useRouter();
  const [lang, setLangState] = useState<Lang>(initial && isLang(initial) ? initial : DEFAULT_LANG);

  useEffect(() => {
    try {
      const stored = window.localStorage.getItem(LANG_STORAGE);
      if (isLang(stored)) setLangState(stored);
      const m = document.cookie.match(new RegExp("(?:^|; )" + LANG_COOKIE + "=([^;]*)"));
      const c = m ? decodeURIComponent(m[1]) : null;
      if (isLang(c)) setLangState(c);
    } catch {}
  }, []);

  const setLang = useCallback((l: Lang) => {
    setLangState(l);
    try {
      window.localStorage.setItem(LANG_STORAGE, l);
      document.cookie = `${LANG_COOKIE}=${l}; path=/; max-age=31536000; SameSite=Lax`;
      document.documentElement.lang = l;
    } catch {}
    // Re-run server components so server-rendered text matches the new language.
    router.refresh();
  }, [router]);

  useEffect(() => {
    document.documentElement.lang = lang;
  }, [lang]);

  const value: Ctx = { lang, setLang, t: (k) => t(lang, k) };
  return <LanguageContext.Provider value={value}>{children}</LanguageContext.Provider>;
}

export function useLanguage() {
  return useContext(LanguageContext);
}

export function useT() {
  return useContext(LanguageContext).t;
}