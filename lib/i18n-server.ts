import { cookies } from "next/headers";
import { DEFAULT_LANG, isLang, LANG_COOKIE, type Lang } from "./i18n";

export async function getLang(): Promise<Lang> {
  try {
    const c = (await cookies()).get(LANG_COOKIE)?.value;
    return isLang(c) ? c : DEFAULT_LANG;
  } catch {
    return DEFAULT_LANG;
  }
}