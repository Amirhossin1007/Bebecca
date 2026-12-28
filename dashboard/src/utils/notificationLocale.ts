import type { TFunction } from "i18next";
import type { NotificationItem } from "types/Notification";

export const PUSH_SYNC_STORAGE_KEY = "rb-push-synced-endpoint";

export const SYSTEM_RULE_KEYS = new Set([
	"admin_traffic",
	"admin_expiry",
	"admin_users_limit",
	"node_offline",
]);

export const normalizePushLang = (language?: string | null) => {
	const value = (language || "en").toLowerCase();
	if (value.startsWith("fa")) return "fa";
	if (value.startsWith("ru")) return "ru";
	if (value.startsWith("zh")) return "zh";
	return "en";
};

const renderPlaceholders = (template: string, values: Record<string, string>) =>
	Object.entries(values).reduce(
		(text, [key, value]) => text.split(`{${key}}`).join(value),
		template,
	);

const BODY_PATTERNS: Record<
	string,
	Array<{ regex: RegExp; map: (m: RegExpMatchArray) => Record<string, string> }>
> = {
	admin_traffic: [
		{
			regex: /reached (\d+)% of its limit \((.+?) of (.+?)\)/i,
			map: (m) => ({ percent: m[1], usage: m[2], limit: m[3] }),
		},
		{
			regex: /به (\d+)% از سقف مجاز رسیده است \((.+?) از (.+?)\)/,
			map: (m) => ({ percent: m[1], usage: m[2], limit: m[3] }),
		},
		{
			regex: /достиг (\d+)% от лимита \((.+?) из (.+?)\)/i,
			map: (m) => ({ percent: m[1], usage: m[2], limit: m[3] }),
		},
		{
			regex: /达到限额的 (\d+)%（(.+?) \/ (.+?)）/,
			map: (m) => ({ percent: m[1], usage: m[2], limit: m[3] }),
		},
	],
	admin_expiry: [
		{
			regex: /expires in (\d+) day\(s\), on (.+?)\.?$/i,
			map: (m) => ({ days: m[1], expire_date: m[2] }),
		},
		{
			regex: /تا (\d+) روز دیگر \(در تاریخ (.+?)\) به پایان می‌رسد/,
			map: (m) => ({ days: m[1], expire_date: m[2] }),
		},
		{
			regex: /истекает через (\d+) дн\. \((.+?)\)\.?$/i,
			map: (m) => ({ days: m[1], expire_date: m[2] }),
		},
		{
			regex: /将在 (\d+) 天后到期（(.+?)）/,
			map: (m) => ({ days: m[1], expire_date: m[2] }),
		},
	],
	admin_users_limit: [
		{
			regex: /using (\d+) of (\d+) allowed users \((\d+)%\)/i,
			map: (m) => ({ users_count: m[1], users_limit: m[2], percent: m[3] }),
		},
		{
			regex:
				/تاکنون (\d+) از (\d+) کاربر مجاز خود را استفاده کرده‌اید \((\d+)%\)/,
			map: (m) => ({ users_count: m[1], users_limit: m[2], percent: m[3] }),
		},
		{
			regex: /Использовано (\d+) из (\d+) допустимых пользователей \((\d+)%\)/i,
			map: (m) => ({ users_count: m[1], users_limit: m[2], percent: m[3] }),
		},
		{
			regex: /已使用 (\d+) \/ (\d+) 个允许的用户（(\d+)%）/,
			map: (m) => ({ users_count: m[1], users_limit: m[2], percent: m[3] }),
		},
	],
	node_offline: [
		{
			regex: /^Node (.+?) is in an error state\.?$/i,
			map: (m) => ({ node: m[1] }),
		},
		{
			regex: /^نود (.+?) در وضعیت خطا قرار دارد\.?$/,
			map: (m) => ({ node: m[1] }),
		},
		{
			regex: /^Нода (.+?) находится в состоянии ошибки\.?$/i,
			map: (m) => ({ node: m[1] }),
		},
		{
			regex: /^节点 (.+?) 处于错误状态[。.]?$/,
			map: (m) => ({ node: m[1] }),
		},
	],
};

export const formatNotificationSender = (
	senderUsername: string,
	t: TFunction,
) =>
	senderUsername === "system"
		? t("notifications.inbox.senderSystem", { defaultValue: "System" })
		: senderUsername;

const formatExpiryDateForLang = (rawDate: string, lang: string): string => {
	const match = rawDate.trim().match(/^(\d{4})-(\d{2})-(\d{2})$/);
	if (!match) return rawDate;
	if (!lang.toLowerCase().startsWith("fa")) return rawDate;
	const parsed = new Date(
		Date.UTC(Number(match[1]), Number(match[2]) - 1, Number(match[3])),
	);
	if (Number.isNaN(parsed.getTime())) return rawDate;
	return new Intl.DateTimeFormat("fa-IR-u-ca-persian", {
		year: "numeric",
		month: "2-digit",
		day: "2-digit",
		numberingSystem: "latn",
	}).format(parsed);
};

export const localizeSystemNotification = (
	item: Pick<NotificationItem, "kind" | "sender_username" | "title" | "body">,
	t: TFunction,
	language?: string,
): { title: string; body: string } => {
	if (item.sender_username !== "system" || !SYSTEM_RULE_KEYS.has(item.kind)) {
		return { title: item.title, body: item.body };
	}

	const title = t(`notifications.rules.defaultTitle.${item.kind}`, {
		defaultValue: item.title,
	});
	const patterns = BODY_PATTERNS[item.kind] ?? [];
	for (const entry of patterns) {
		const match = item.body.trim().match(entry.regex);
		if (!match) continue;
		const bodyTemplate = t(`notifications.rules.defaultBody.${item.kind}`, {
			defaultValue: "",
		});
		if (!bodyTemplate) break;
		const values = entry.map(match);
		if (values.expire_date && language) {
			values.expire_date = formatExpiryDateForLang(
				values.expire_date,
				language,
			);
		}
		return {
			title,
			body: renderPlaceholders(bodyTemplate, values),
		};
	}

	return { title, body: item.body };
};
