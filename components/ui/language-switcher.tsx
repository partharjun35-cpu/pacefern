"use client";

import { LANGS, type Lang } from "@/lib/i18n";
import { useLanguage } from "@/components/language-provider";
import { cn } from "@/lib/utils";

export function LanguageSwitcher({ className }: { className?: string }) {
  const { lang, setLang } = useLanguage();
  return (
    <div className={cn("flex items-center gap-1 rounded-lg border border-line bg-panel/60 p-1", className)}>
      {LANGS.map((l) => (
        <button
          key={l.code}
          type="button"
          onClick={() => setLang(l.code as Lang)}
          className={cn(
            "rounded-md px-2 py-1 text-[11px] font-semibold transition",
            lang === l.code ? "bg-accent text-white" : "text-ink-2 hover:text-ink",
          )}
          aria-label={l.label}
        >
          {l.native}
        </button>
      ))}
    </div>
  );
}