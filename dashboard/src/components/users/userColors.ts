import type { Status } from "types/User";

export type UsageTone = "unlimited" | "ok" | "warn" | "critical";

export const getUsageTone = (
	percent: number,
	isUnlimited: boolean,
): UsageTone => {
	if (isUnlimited) return "unlimited";
	if (percent >= 85) return "critical";
	if (percent >= 65) return "warn";
	return "ok";
};

export const USAGE_TONE_BAR_CLASSES: Record<UsageTone, string> = {
	unlimited: "bg-sky-600/55 dark:bg-sky-400/55",
	ok: "bg-emerald-600 dark:bg-emerald-500",
	warn: "bg-amber-600 dark:bg-amber-500",
	critical: "bg-red-600 dark:bg-red-500",
};

export const USAGE_TONE_PERCENT_CLASSES: Record<UsageTone, string> = {
	unlimited: "text-panel-text-muted",
	ok: "text-panel-text-muted",
	warn: "text-amber-800 dark:text-amber-400",
	critical: "text-red-700 dark:text-red-400",
};

export const USER_STATUS_TONES: Record<
	Status,
	{ text: string; dot: string }
> = {
	active: {
		text: "text-emerald-700 dark:text-emerald-400",
		dot: "bg-emerald-600 dark:bg-emerald-400",
	},
	connected: {
		text: "text-emerald-700 dark:text-emerald-400",
		dot: "bg-emerald-600 dark:bg-emerald-400",
	},
	on_hold: {
		text: "text-violet-700 dark:text-violet-400",
		dot: "bg-violet-600 dark:bg-violet-400",
	},
	expired: {
		text: "text-amber-800 dark:text-amber-400",
		dot: "bg-amber-600 dark:bg-amber-400",
	},
	connecting: {
		text: "text-amber-800 dark:text-amber-400",
		dot: "bg-amber-600 dark:bg-amber-400",
	},
	limited: {
		text: "text-red-700 dark:text-red-400",
		dot: "bg-red-600 dark:bg-red-400",
	},
	error: {
		text: "text-red-700 dark:text-red-400",
		dot: "bg-red-600 dark:bg-red-400",
	},
	disabled: {
		text: "text-panel-text-muted",
		dot: "bg-panel-text-muted",
	},
};
