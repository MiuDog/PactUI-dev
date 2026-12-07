import type { UiStrings } from "@pactui/ui";
import i18n from "i18next";
import { initReactI18next, useTranslation } from "react-i18next";
import { en, enUi } from "./en";
import { zhHant } from "./zh-Hant";

export const LANGUAGES = [
  { code: "zh-Hant", label: "繁體中文" },
  { code: "en", label: "English" },
] as const;
export type Lang = (typeof LANGUAGES)[number]["code"];

const KEY = "pactui.lang";

function initialLang(): Lang {
  try {
    const q = typeof window !== "undefined" ? new URLSearchParams(window.location.search).get("lang") : null;
    const v = q ?? localStorage.getItem(KEY);
    if (v === "en" || v === "zh-Hant") return v;
  } catch {
    /* ignore */
  }
  return "zh-Hant";
}

void i18n.use(initReactI18next).init({
  resources: { "zh-Hant": { translation: zhHant }, en: { translation: en } },
  lng: initialLang(),
  fallbackLng: "zh-Hant",
  interpolation: { escapeValue: false },
  returnNull: false,
});

function syncHtmlLang(lng: string) {
  if (typeof document !== "undefined") document.documentElement.lang = lng;
}
syncHtmlLang(i18n.language);
i18n.on("languageChanged", syncHtmlLang);

export function setLanguage(lng: Lang) {
  try {
    localStorage.setItem(KEY, lng);
  } catch {
    /* ignore */
  }
  void i18n.changeLanguage(lng);
}

/** Strings for @pactui/ui components (they ship zh-Hant defaults). */
export function useUiStringsFor(): Partial<UiStrings> {
  const { i18n: inst } = useTranslation();
  return inst.language === "en" ? enUi : {};
}

export default i18n;
