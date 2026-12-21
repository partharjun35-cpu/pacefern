"use client";

import { ThemeProvider } from "@/components/theme-provider";
import { ToastProvider } from "@/components/toast-provider";
import { LanguageProvider } from "@/components/language-provider";
import type { Lang } from "@/lib/i18n";

export function Providers({ children, initialLang }: { children: React.ReactNode; initialLang?: Lang }) {
  return (
    <ThemeProvider>
      <LanguageProvider initial={initialLang}>
        <ToastProvider>{children}</ToastProvider>
      </LanguageProvider>
    </ThemeProvider>
  );
}
