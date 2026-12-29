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
	unlimited: "bg-cyan-700/60 dark:bg-panel-info/65",
	ok: "bg-green-600 dark:bg-panel-success",
	warn: "bg-orange-600 dark:bg-panel-warning",
	critical: "bg-red-600 dark:bg-panel-danger",
};

export const USAGE_TONE_PERCENT_CLASSES: Record<UsageTone, string> = {
	unlimited: "text-panel-text-muted",
	ok: "text-panel-text-muted",
	warn: "text-orange-700 dark:text-panel-warning",
	critical: "text-red-700 dark:text-red-400",
};

export const USER_STATUS_TONES: Record<
	Status,
	{ text: string; dot: string; pill: string }
> = {
	active: {
		text: "text-green-700 dark:text-panel-success",
		dot: "bg-green-600 dark:bg-panel-success",
		pill: "bg-green-600/12 text-green-700 dark:bg-panel-success/15 dark:text-panel-success",
	},
	connected: {
		text: "text-green-700 dark:text-panel-success",
		dot: "bg-green-600 dark:bg-panel-success",
		pill: "bg-green-600/12 text-green-700 dark:bg-panel-success/15 dark:text-panel-success",
	},
	on_hold: {
		text: "text-purple-700 dark:text-purple-300",
		dot: "bg-purple-600 dark:bg-purple-400",
		pill: "bg-purple-600/12 text-purple-700 dark:bg-purple-400/15 dark:text-purple-300",
	},
	expired: {
		text: "text-orange-700 dark:text-panel-warning",
		dot: "bg-orange-600 dark:bg-panel-warning",
		pill: "bg-orange-600/12 text-orange-700 dark:bg-panel-warning/15 dark:text-panel-warning",
	},
	connecting: {
		text: "text-orange-700 dark:text-panel-warning",
		dot: "bg-orange-600 dark:bg-panel-warning",
		pill: "bg-orange-600/12 text-orange-700 dark:bg-panel-warning/15 dark:text-panel-warning",
	},
	limited: {
		text: "text-red-700 dark:text-red-400",
		dot: "bg-red-600 dark:bg-panel-danger",
		pill: "bg-red-600/12 text-red-700 dark:bg-panel-danger/15 dark:text-red-400",
	},
	error: {
		text: "text-red-700 dark:text-red-400",
		dot: "bg-red-600 dark:bg-panel-danger",
		pill: "bg-red-600/12 text-red-700 dark:bg-panel-danger/15 dark:text-red-400",
	},
	disabled: {
		text: "text-panel-text-muted",
		dot: "bg-panel-text-muted",
		pill: "bg-panel-elevated text-panel-text-secondary",
	},
};
