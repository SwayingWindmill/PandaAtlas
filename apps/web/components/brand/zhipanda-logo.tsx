/* eslint-disable @next/next/no-img-element -- a fixed local SVG gains nothing from the image pipeline. */

import { cn } from "@/lib/utils";

/** The tilted panda face. It carries its own white, black and pink, so it looks the same on every ground. */
export function ZhiPandaMark({ className }: { className?: string }) {
  return <img src="/brand/zhipanda-mark.svg" alt="" className={cn("block aspect-square shrink-0", className)} />;
}

export function ZhiPandaLogo({ locale, className }: { locale: "zh" | "en"; className?: string }) {
  return (
    <span className={cn("inline-flex items-center gap-2.5", className)}>
      <ZhiPandaMark className="size-10" />
      <strong
        lang="zh-CN"
        className="text-[1.5rem] leading-none font-black"
        style={{ fontFamily: "var(--zp-font-display-cjk)" }}
      >
        吱熊猫
      </strong>
      <span className="sr-only">{locale === "zh" ? "吱熊猫" : "ZhiPanda"}</span>
    </span>
  );
}
