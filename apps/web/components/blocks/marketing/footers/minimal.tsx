import type { Route } from "next";
import Link from "next/link";

import { ZhiPandaLogo } from "@/components/brand/zhipanda-logo";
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
        { title: zh ? "地图" : "Map", href: `/${locale}/map` },
        { title: zh ? "家谱" : "Family tree", href: `/${locale}/families` },
        { title: zh ? "日历" : "Calendar", href: `/${locale}/moments` },
        { title: zh ? "游戏" : "Games", href: `/${locale}/games` },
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
    <footer className="mt-16 border-t-[0.5px] border-[var(--pa-color-line)] bg-[var(--pa-color-surface)] text-[var(--pa-color-ink)]">
      <div className="mx-auto w-[min(var(--pa-content-max),calc(100%-2*var(--pa-space-page)))] pb-10 pt-12">
        <div className="grid gap-10 md:grid-cols-[minmax(0,1fr)_minmax(16rem,auto)] md:gap-14">
          <div>
            <Link
              href={`/${locale}` as Route}
              className="inline-flex"
              aria-label={brandHomeLabel(locale)}
            >
              <ZhiPandaLogo locale={locale} />
            </Link>
          </div>

          <div className="grid grid-cols-2 gap-x-12 gap-y-8">
            {groups.map((group) => (
              <nav key={group.id} aria-labelledby={group.id}>
                <p id={group.id} className="text-xs font-semibold text-[var(--pa-color-ink-muted)]">{group.title}</p>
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

        <div className="mt-10 flex flex-wrap items-center gap-x-6 border-t-[0.5px] border-[var(--pa-color-line)] pt-5">
          <p className="text-xs text-[var(--pa-color-ink-muted)]">© {new Date().getFullYear()} ZhiPanda</p>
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
