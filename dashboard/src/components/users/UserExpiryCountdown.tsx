import { cn } from "lib/cn";
import { type FC, memo, useCallback, useSyncExternalStore } from "react";
import { useTranslation } from "react-i18next";
import type { Status } from "types/User";
import {
	formatLocalizedDuration,
	isPersianLanguage,
} from "utils/userFormatting";

const DAY_SECONDS = 86400;
const URGENT_WINDOW_SECONDS = DAY_SECONDS;
const EXPIRY_UNITS = [
	["Y", 365 * DAY_SECONDS],
	["M", 30 * DAY_SECONDS],
	["D", DAY_SECONDS],
	["H", 3600],
] as const;

type ExpiryTickerTier = "none" | "coarse" | "live";

const liveListeners = new Set<() => void>();
const coarseListeners = new Set<() => void>();
let liveTimerId: ReturnType<typeof globalThis.setInterval> | null = null;
let coarseTimerId: ReturnType<typeof globalThis.setInterval> | null = null;
let cachedNowSeconds = Math.floor(Date.now() / 1000);
let visibilityBound = false;

const emitExpiryTick = (listeners: Set<() => void>) => {
	cachedNowSeconds = Math.floor(Date.now() / 1000);
	for (const listener of listeners) {
		listener();
	}
};

const handleVisibilitySync = () => {
	if (
		typeof document !== "undefined" &&
		document.visibilityState === "visible"
	) {
		cachedNowSeconds = Math.floor(Date.now() / 1000);
		for (const listener of liveListeners) listener();
		for (const listener of coarseListeners) listener();
	}
};

const ensureVisibilityListener = () => {
	if (visibilityBound || typeof document === "undefined") return;
	document.addEventListener("visibilitychange", handleVisibilitySync);
	visibilityBound = true;
};

const cleanupVisibilityListenerIfIdle = () => {
	if (
		!visibilityBound ||
		typeof document === "undefined" ||
		liveListeners.size > 0 ||
		coarseListeners.size > 0
	) {
		return;
	}
	document.removeEventListener("visibilitychange", handleVisibilitySync);
	visibilityBound = false;
};

export const subscribeExpiryTick = (
	tier: ExpiryTickerTier,
	listener: () => void,
) => {
	if (tier === "none") {
		return () => {};
	}
	const latestSeconds = Math.floor(Date.now() / 1000);
	if (latestSeconds !== cachedNowSeconds) {
		cachedNowSeconds = latestSeconds;
		queueMicrotask(listener);
	}
	ensureVisibilityListener();
	if (tier === "live") {
		liveListeners.add(listener);
		if (liveTimerId === null) {
			liveTimerId = globalThis.setInterval(() => {
				emitExpiryTick(liveListeners);
			}, 1000);
		}
		return () => {
			liveListeners.delete(listener);
			if (liveListeners.size === 0 && liveTimerId !== null) {
				globalThis.clearInterval(liveTimerId);
				liveTimerId = null;
			}
			cleanupVisibilityListenerIfIdle();
		};
	}

	coarseListeners.add(listener);
	if (coarseTimerId === null) {
		coarseTimerId = globalThis.setInterval(() => {
			emitExpiryTick(coarseListeners);
		}, 30_000);
	}
	return () => {
		coarseListeners.delete(listener);
		if (coarseListeners.size === 0 && coarseTimerId !== null) {
			globalThis.clearInterval(coarseTimerId);
			coarseTimerId = null;
		}
		cleanupVisibilityListenerIfIdle();
	};
};

export const getExpiryTickerState = () => ({
	liveCount: liveListeners.size,
	coarseCount: coarseListeners.size,
	hasLiveTimer: liveTimerId !== null,
	hasCoarseTimer: coarseTimerId !== null,
});

const getNowSecondsSnapshot = () => cachedNowSeconds;
const noopSubscribe = () => () => {};

type UserExpiryCountdownProps = {
	expire?: number | null;
	status?: Status;
};

type Urgency = "none" | "soon" | "urgent" | "expired";

const pad = (value: number) => String(value).padStart(2, "0");

export const formatExpiryClock = (remainingSeconds: number): string => {
	const remaining = Math.max(0, Math.floor(remainingSeconds));
	const hours = Math.floor(remaining / 3600);
	const minutes = Math.floor((remaining % 3600) / 60);
	const seconds = remaining % 60;
	return `${pad(hours)}:${pad(minutes)}:${pad(seconds)}`;
};

export const formatExpiryDuration = (remainingSeconds: number): string => {
	let rest = Math.max(0, Math.floor(remainingSeconds));
	const parts: string[] = [];
	for (const [label, seconds] of EXPIRY_UNITS) {
		const value = Math.floor(rest / seconds);
		if (value > 0) {
			parts.push(`${value}${label}`);
			rest %= seconds;
		}
		if (parts.length === 2) break;
	}
	return parts.join(", ") || "<1H";
};

const getUrgency = (remainingSeconds: number): Urgency => {
	if (remainingSeconds <= 0) return "expired";
	if (remainingSeconds <= URGENT_WINDOW_SECONDS) return "urgent";
	if (remainingSeconds <= 3 * DAY_SECONDS) return "soon";
	return "none";
};

const URGENCY_TEXT_CLASSES: Record<Urgency, string> = {
	none: "text-panel-text",
	soon: "text-amber-800 dark:text-amber-400",
	urgent: "text-red-700 dark:text-red-400",
	expired: "text-red-700 dark:text-red-400",
};

const UserExpiryCountdownInner: FC<UserExpiryCountdownProps> = ({
	expire,
	status,
}) => {
	const { t, i18n } = useTranslation();
	const lang = i18n.resolvedLanguage || i18n.language || "en";
	const isFa = isPersianLanguage(lang);
	const currentRemaining = expire ? expire - cachedNowSeconds : null;
	const tickerTier: ExpiryTickerTier =
		!expire || status === "on_hold" || status === "expired"
			? "none"
			: currentRemaining !== null && currentRemaining <= 0
				? "none"
				: currentRemaining !== null && currentRemaining < URGENT_WINDOW_SECONDS
					? "live"
					: "coarse";

	const subscribe = useCallback(
		(onStoreChange: () => void) =>
			tickerTier === "none"
				? noopSubscribe()
				: subscribeExpiryTick(tickerTier, onStoreChange),
		[tickerTier],
	);

	const nowSeconds = useSyncExternalStore(
		subscribe,
		getNowSecondsSnapshot,
		getNowSecondsSnapshot,
	);
	const remaining = expire ? expire - nowSeconds : null;
	const isLiveCountdown =
		remaining !== null && remaining > 0 && remaining < URGENT_WINDOW_SECONDS;

	if (status === "on_hold" || !expire || remaining === null) {
		return (
			<p className="text-start text-[13px] font-semibold leading-none text-panel-text-muted">
				<span aria-hidden="true">∞</span>
				<span className="sr-only">{t("unlimited")}</span>
			</p>
		);
	}

	const urgency = status === "expired" ? "expired" : getUrgency(remaining);
	const isExpired = urgency === "expired";

	if (isExpired) {
		return (
			<p
				data-slot="user-expiry-countdown"
				data-urgency={urgency}
				className={cn(
					"truncate text-start text-[13px] font-semibold",
					URGENCY_TEXT_CLASSES[urgency],
				)}
			>
				{t("status.expired")}
			</p>
		);
	}

	return (
		<p
			data-slot="user-expiry-countdown"
			data-urgency={urgency}
			className={cn(
				"truncate text-start text-[13px] font-semibold",
				isFa
					? "[font-variant-numeric:normal] [font-feature-settings:normal]"
					: "rb-tabular tabular-nums",
				URGENCY_TEXT_CLASSES[urgency],
			)}
		>
			<span
				dir={isFa ? "rtl" : "ltr"}
				className="inline-block [unicode-bidi:isolate]"
			>
				{isFa
					? formatLocalizedDuration(remaining, lang, 2)
					: isLiveCountdown
						? formatExpiryClock(remaining)
						: formatExpiryDuration(remaining)}
			</span>
		</p>
	);
};

export const UserExpiryCountdown = memo(UserExpiryCountdownInner);
