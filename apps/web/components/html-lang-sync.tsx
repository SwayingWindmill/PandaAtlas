"use client";

import { useEffect } from "react";

export function HtmlLangSync({ lang }: { lang: "zh-CN" | "en" }) {
  useEffect(() => {
    if (document.documentElement.lang !== lang) {
      document.documentElement.lang = lang;
    }
  }, [lang]);

  return null;
}
