import type { PublicLocale } from "@/lib/locales";

const monthName = (month: number) =>
  new Date(Date.UTC(2024, month - 1, 1)).toLocaleString("en", { month: "short", timeZone: "UTC" });

/** How the home page and the birthday page name a month and a day. */
export const dateCopy: Record<PublicLocale, {
  month: string;
  day: string;
  monthOption: (month: number) => string;
  dayOption: (day: number) => string;
  date: (month: number, day: number) => string;
}> = {
  zh: {
    month: "月",
    day: "日",
    monthOption: (month) => `${month} 月`,
    dayOption: (day) => `${day} 日`,
    date: (month, day) => `${month}月${day}日`,
  },
  en: {
    month: "Month",
    day: "Day",
    monthOption: monthName,
    dayOption: (day) => String(day),
    date: (month, day) => `${monthName(month)} ${day}`,
  },
};
