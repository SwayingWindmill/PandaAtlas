import type { components } from "@zhipanda/api-client";
import type { Href } from "expo-router";

import { resolveNotificationHref } from "./push-routing";

// The in-app inbox: messages the API projects for a fan's followed pandas, and which kinds reach them where.
// Pure rules here, calls in inbox.ts.

export type Message = components["schemas"]["NotificationMessageDto"];
export type Preference = components["schemas"]["NotificationPreferenceDto"];
type Category = Preference["category"];
type Channel = Preference["channel"];

export interface MessageView {
  title: string;
  detail: string | null;
  /** The panda the message is about, when it can be opened. */
  pandaId: string | null;
  href: Href | null;
}

function nonEmpty(value: unknown): string | null {
  return typeof value === "string" && value.trim() !== "" ? value.trim() : null;
}

export function defaultChannelEnabled(channel: Channel, category: Category): boolean {
  if (channel === "station") return true;
  if (channel === "push") return category !== "knowledge_update";
  return false;
}

function isMergedBirthday(content: Record<string, unknown>): boolean {
  return (Array.isArray(content.pandas) && content.pandas.length >= 2) || (typeof content.count === "number" && content.count >= 2);
}

function birthdayDigestView(
  content: Record<string, unknown>,
  pandaName: (pandaId: string) => string | null,
  pandaSlug?: (pandaId: string) => string | null,
): MessageView {
  const entries = Array.isArray(content.pandas) ? content.pandas : [];
  const total =
    typeof content.count === "number" && Number.isInteger(content.count) && content.count >= 2
      ? content.count
      : entries.length;
  const names = entries
    .map((raw) => {
      if (typeof raw !== "object" || raw === null) return null;
      const item = raw as Record<string, unknown>;
      const pandaId = nonEmpty(item.pandaId);
      return (pandaId && pandaName(pandaId)) ?? nonEmpty(item.pandaName);
    })
    .filter((name): name is string => name !== null);
  const preview = names.slice(0, 2).join("、");
  const fallbackDetail =
    preview === "" ? `共 ${total} 只关注熊猫` : total > 2 ? `${preview}等 ${total} 只关注熊猫` : `${preview}，共 ${total} 只`;
  return {
    title: `今天有 ${total} 只关注的熊猫过生日`,
    detail: nonEmpty(content.summary) ?? fallbackDetail,
    pandaId: null,
    href: resolveNotificationHref(content, pandaSlug) ?? "/notifications",
  };
}

/** What a message says, from its content kind; content the app does not know yet still reads as a notice. */
export function messageView(
  message: Message,
  pandaName: (pandaId: string) => string | null,
  pandaSlug?: (pandaId: string) => string | null,
): MessageView {
  const content = message.content;
  if (content.erased === true) return { title: "这条通知已清除", detail: null, pandaId: null, href: null };

  if (content.kind === "birthday_reminder") {
    if (isMergedBirthday(content)) {
      return birthdayDigestView(content, pandaName, pandaSlug);
    }
    const pandaId = nonEmpty(content.pandaId);
    const name = (pandaId && pandaName(pandaId)) ?? nonEmpty(content.pandaName) ?? "关注的熊猫";
    const age = typeof content.age === "number" && Number.isInteger(content.age) && content.age >= 1 ? `${content.age}岁` : "";
    const tomorrow = content.leadDays === 1;
    return {
      title: tomorrow ? `明天是${name}${age}生日` : `今天是${name}${age}生日`,
      detail: tomorrow ? `提前祝${name}生日快乐` : `去看看${name}的档案和动态`,
      pandaId,
      href: resolveNotificationHref(content, pandaSlug),
    };
  }

  if (content.kind === "panda_news") {
    const pandaId = nonEmpty(content.pandaId);
    const name = (pandaId && pandaName(pandaId)) ?? nonEmpty(content.pandaName) ?? "关注的熊猫";
    return {
      title: `${name}有新动态`,
      detail: nonEmpty(content.title) ?? nonEmpty(content.summary),
      pandaId,
      href: resolveNotificationHref(content, pandaSlug),
    };
  }

  if (content.kind === "venue_news") {
    const venue = nonEmpty(content.institutionName) ?? "关注的场馆";
    return {
      title: `${venue}有新公告`,
      detail: nonEmpty(content.title) ?? nonEmpty(content.summary),
      pandaId: null,
      href: resolveNotificationHref(content, pandaSlug),
    };
  }

  if (content.kind === "knowledge_update") {
    const count = typeof content.changedResourceCount === "number" ? content.changedResourceCount : null;
    const version = typeof content.releaseVersion === "string" ? content.releaseVersion : null;
    return {
      title: "关注的熊猫资料更新了",
      detail:
        [count === null ? null : `${count} 处变化`, version && `版本 ${version}`].filter(Boolean).join("　") || null,
      pandaId: null,
      href: "/notifications",
    };
  }

  if (content.kind === "publication_control" && typeof content.resourceId === "string") {
    const name = pandaName(content.resourceId) ?? "一只关注的熊猫";
    return content.action === "restored"
      ? {
          title: `${name}的资料恢复公开了`,
          detail: null,
          pandaId: content.resourceId,
          href: resolveNotificationHref(content, pandaSlug) ?? "/notifications",
        }
      : { title: `${name}的资料暂时下线核对`, detail: "核对完成后会再通知你。", pandaId: null, href: null };
  }

  return {
    title: message.category === "correction" ? "资料有更正" : "关注的熊猫有新消息",
    detail: null,
    pandaId: null,
    href: null,
  };
}

export function unreadCount(messages: Message[]): number {
  return messages.filter((message) => message.readAt === null).length;
}

const PREFERENCE_ROWS: { category: Category; channel: Channel; label: string }[] = [
  { category: "birthday_reminder", channel: "push", label: "生日提醒，手机推送" },
  { category: "birthday_reminder", channel: "station", label: "生日提醒，App 内通知" },
  { category: "birthday_reminder", channel: "email", label: "生日提醒，邮件" },
  { category: "panda_news", channel: "push", label: "关注熊猫新动态，手机推送" },
  { category: "panda_news", channel: "station", label: "关注熊猫新动态，App 内通知" },
  { category: "panda_news", channel: "email", label: "关注熊猫新动态，邮件" },
  { category: "venue_news", channel: "push", label: "关注场馆公告，手机推送" },
  { category: "venue_news", channel: "station", label: "关注场馆公告，App 内通知" },
  { category: "venue_news", channel: "email", label: "关注场馆公告，邮件" },
  { category: "knowledge_update", channel: "push", label: "资料更新，手机推送" },
  { category: "knowledge_update", channel: "station", label: "资料更新，App 内通知" },
  { category: "knowledge_update", channel: "email", label: "资料更新，邮件" },
  { category: "correction", channel: "push", label: "资料下线或恢复，手机推送" },
  { category: "correction", channel: "station", label: "资料下线或恢复，App 内通知" },
  { category: "correction", channel: "email", label: "资料下线或恢复，邮件" },
];

export interface PreferenceRow {
  category: Category;
  channel: Channel;
  label: string;
  enabled: boolean;
}

/** The API returns every kind and channel with its default filled in; rows keep a fixed, readable order. */
export function preferenceRows(preferences: Preference[]): PreferenceRow[] {
  return PREFERENCE_ROWS.flatMap((row) => {
    const stored = preferences.find((item) => item.category === row.category && item.channel === row.channel);
    return stored ? [{ ...row, enabled: stored.enabled }] : [];
  });
}

/** "10月26日 14:05". */
export function messageTime(iso: string, now = new Date()): string {
  const at = new Date(iso);
  const pad = (value: number) => String(value).padStart(2, "0");
  const day = `${at.getMonth() + 1}月${at.getDate()}日`;
  const year = at.getFullYear() === now.getFullYear() ? "" : `${at.getFullYear()}年`;
  return `${year}${day} ${pad(at.getHours())}:${pad(at.getMinutes())}`;
}
