import type { Route } from "next";
import Link from "next/link";

import { ZhiPandaMark } from "@/components/brand/zhipanda-logo";
import { brandHomeLabel } from "@/lib/locales";

export default function FooterMinimal({
  locale,
  contributeEnabled = false,
}: {
  locale: "zh" | "en";
  contributeEnabled?: boolean;
}) {
  const zh = locale === "zh";
  const groups = [
    {
      id: "footer-nav-browse",
      title: zh ? "浏览" : "Browse",
      links: [
        { title: zh ? "熊猫" : "Pandas", href: `/${locale}/pandas` },
        { title: zh ? "近况" : "News", href: `/${locale}/news` },
        { title: zh ? "直播" : "Live cams", href: `/${locale}/live` },
        { title: zh ? "地图" : "Map", href: `/${locale}/map` },
        { title: zh ? "家谱" : "Family tree", href: `/${locale}/families` },
        { title: zh ? "认脸" : "Faces", href: `/${locale}/games/guess` },
        { title: zh ? "每日一猫" : "Daily Panda", href: `/${locale}/games/daily` },
        { title: zh ? "生日" : "Birthdays", href: `/${locale}/birthdays` },
        { title: zh ? "科普" : "Learn", href: `/${locale}/learn` },
      ],
    },
    {
      id: "footer-nav-yours",
      title: zh ? "我的" : "Yours",
      links: [
        { title: zh ? "我的熊猫" : "My Pandas", href: `/${locale}/me` },
        { title: zh ? "搜索" : "Search", href: `/${locale}/search` },
        ...(contributeEnabled
          ? [{ title: zh ? "发现错误" : "Report a mistake", href: `/${locale}/contribute` }]
          : []),
      ],
    },
  ];

  return (
    <footer className="mt-16 bg-[var(--pa-color-ink)] text-[var(--pa-color-canvas)]">
      <div className="px-[max(clamp(1rem,4.4vw,4rem),env(safe-area-inset-left),env(safe-area-inset-right))] pb-10 pt-[clamp(3rem,6vw,5.5rem)]">
        <div className="grid gap-10 md:grid-cols-[minmax(0,1fr)_minmax(16rem,auto)] md:gap-14">
          <div>
            <Link
              href={`/${locale}` as Route}
              className="inline-flex items-end gap-5"
              aria-label={brandHomeLabel(locale)}
            >
              <ZhiPandaMark className="w-[clamp(7rem,14vw,12rem)]" />
              <strong lang="zh-CN" className="text-[1.75rem] leading-tight font-black" style={{ fontFamily: "var(--zp-font-display-cjk)" }}>吱熊猫</strong>
            </Link>
            <p className="mt-6 text-[2rem] leading-tight font-black" style={{ fontFamily: "var(--font-display)" }}>
              {zh ? "明天见" : "See you tomorrow"}
            </p>
          </div>

          <div className="grid grid-cols-2 gap-x-12 gap-y-8">
            {groups.map((group) => (
              <nav key={group.id} aria-labelledby={group.id}>
                <p id={group.id} className="text-xs font-semibold text-[var(--pa-color-on-ink-muted)]">{group.title}</p>
                <ul className="mt-3 grid">
                  {group.links.map((link) => (
                    <li key={link.href}>
                      <Link
                        href={link.href as Route}
                        className="inline-flex min-h-10 items-center text-base font-medium hover:underline hover:underline-offset-[3px]"
                      >
                        {link.title}
                      </Link>
                    </li>
                  ))}
                </ul>
              </nav>
            ))}
          </div>
        </div>

        <div className="mt-10 flex flex-wrap items-center gap-x-6 pt-5">
          <p className="text-xs text-[var(--pa-color-on-ink-muted)]">© {new Date().getFullYear()} ZhiPanda</p>
          {[
            { title: zh ? "关于吱熊猫" : "About", href: `/${locale}/about` },
            { title: zh ? "下载 App" : "Get the app", href: `/${locale}/app` },
          ].map((link) => (
            <Link
              key={link.href}
              href={link.href as Route}
              className="inline-flex min-h-10 items-center text-base font-medium hover:underline hover:underline-offset-[3px]"
            >
              {link.title}
            </Link>
          ))}
          <Link
            href={`/${locale}/terms` as Route}
            className="inline-flex min-h-10 items-center text-base font-medium hover:underline hover:underline-offset-[3px]"
          >
            {zh ? "用户协议" : "Terms"}
          </Link>
          <Link
            href={`/${locale}/privacy` as Route}
            className="inline-flex min-h-10 items-center text-base font-medium hover:underline hover:underline-offset-[3px]"
          >
            {zh ? "隐私政策" : "Privacy"}
          </Link>
        </div>
      </div>
    </footer>
  );
}
