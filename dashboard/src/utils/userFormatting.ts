import i18n from "i18next";
import { parseServerTimeToUnix } from "./dateFormatter";
import { formatBytes } from "./formatByte";

const PERSIAN_DIGITS = ["۰", "۱", "۲", "۳", "۴", "۵", "۶", "۷", "۸", "۹"];
const LATIN_BYTE_UNITS = ["B", "KB", "MB", "GB", "TB", "PB", "EB", "ZB", "YB"];

const DAY_SECONDS = 86400;
const HOUR_SECONDS = 3600;
const MINUTE_SECONDS = 60;

const PERSIAN_DURATION_UNITS = [
	["سال", 365 * DAY_SECONDS],
	["ماه", 30 * DAY_SECONDS],
	["روز", DAY_SECONDS],
	["ساعت", HOUR_SECONDS],
	["دقیقه", MINUTE_SECONDS],
	["ثانیه", 1],
] as const;

const LATIN_DURATION_UNITS = [
	["Y", 365 * DAY_SECONDS],
	["M", 30 * DAY_SECONDS],
	["D", DAY_SECONDS],
	["H", HOUR_SECONDS],
] as const;

export const getActiveLanguage = (lang?: string): string =>
	(lang ?? i18n.resolvedLanguage ?? i18n.language ?? "en").toLowerCase();

export const isPersianLanguage = (lang?: string): boolean =>
	getActiveLanguage(lang).startsWith("fa");

export const toPersianDigits = (input: string | number): string =>
	String(input).replace(
		/\d/g,
		(digit) => PERSIAN_DIGITS[Number(digit)] ?? digit,
	);

export const formatLocalizedNumber = (
	value: number,
	lang?: string,
	options?: Intl.NumberFormatOptions,
): string => {
	const safe = Number.isFinite(value) ? value : 0;
	if (isPersianLanguage(lang)) {
		return new Intl.NumberFormat("fa-IR", {
			...options,
			numberingSystem: "arabext",
		}).format(safe);
	}
	return new Intl.NumberFormat("en-US", options).format(safe);
};

export const formatLocalizedDecimal = (
	value: number,
	maxDecimals: number,
	lang?: string,
): string => {
	const safe = Number.isFinite(value) ? value : 0;
	const rounded = Number(safe.toFixed(Math.max(0, maxDecimals)));
	return formatLocalizedNumber(rounded, lang, {
		maximumFractionDigits: Math.max(0, maxDecimals),
		useGrouping: false,
	});
};

export const formatLocalizedPercent = (
	value: number,
	lang?: string,
	options?: Intl.NumberFormatOptions,
): string => {
	const formatted = formatLocalizedNumber(value, lang, options);
	return isPersianLanguage(lang) ? `${formatted}٪` : `${formatted}%`;
};

export const formatLocalizedSharePercent = (
	part: number,
	whole: number,
	lang?: string,
): string => {
	const fa = isPersianLanguage(lang);
	if (whole <= 0 || part <= 0) return fa ? "۰٪" : "0%";
	if (part >= whole) return fa ? "۱۰۰٪" : "100%";
	const raw = (part / whole) * 100;
	if (raw < 0.1) return fa ? "کمتر از ۰٫۱٪" : "<0.1%";
	if (raw > 99.9) return fa ? "بیش از ۹۹٫۹٪" : ">99.9%";
	return formatLocalizedPercent(raw, lang, { maximumFractionDigits: 1 });
};

export const formatLocalizedId = (id: number, lang?: string): string => {
	const num = formatLocalizedNumber(id, lang, { useGrouping: false });
	return `#${num}`;
};

export const formatLocalizedBytesParts = (
	bytes: number,
	decimals = 2,
	_lang?: string,
): [string, string] => {
	const units = LATIN_BYTE_UNITS;
	if (!+bytes || bytes <= 0) {
		return ["0", units[0]];
	}
	const k = 1024;
	const dm = decimals < 0 ? 0 : decimals;
	const index = Math.min(
		Math.max(Math.floor(Math.log(bytes) / Math.log(k)), 0),
		units.length - 1,
	);
	const rawValue = parseFloat((bytes / k ** index).toFixed(dm));
	return [String(rawValue), units[index]];
};

export const formatLocalizedBytes = (
	bytes: number,
	decimals = 2,
	_lang?: string,
): string => formatBytes(bytes, decimals);

export const formatLocalizedSpeed = (
	bytesPerSecond: number,
	_lang?: string,
): string => `${formatBytes(bytesPerSecond)}/s`;

export const formatLocalizedSpeedLimit = (
	kbps: number,
	_lang?: string,
): string => {
	const safe = Math.max(0, kbps);
	if (safe < 1000) return `${safe} kbps`;
	return `${Number((safe / 1000).toFixed(2))} Mbps`;
};

export const formatLocalizedUsagePair = (
	used: number,
	total: number | null,
	lang?: string,
): string => {
	const fa = isPersianLanguage(lang);
	const [usedValue, usedUnit] = formatLocalizedBytesParts(used, 2, lang);
	if (total === 0 || total === null) {
		return fa ? `${usedValue} ${usedUnit} از ∞` : `${usedValue} ${usedUnit}/∞`;
	}
	const [totalValue, totalUnit] = formatLocalizedBytesParts(total, 2, lang);
	if (fa) {
		if (usedUnit === totalUnit) {
			return `${usedValue} از ${totalValue} ${totalUnit}`;
		}
		return `${usedValue} ${usedUnit} از ${totalValue} ${totalUnit}`;
	}
	if (usedUnit === totalUnit) return `${usedValue}/${totalValue} ${totalUnit}`;
	return `${usedValue} ${usedUnit}/${totalValue} ${totalUnit}`;
};

export const formatLocalizedDuration = (
	remainingSeconds: number,
	lang?: string,
	maxParts = 2,
): string => {
	let rest = Math.max(0, Math.floor(remainingSeconds));
	if (isPersianLanguage(lang)) {
		if (rest === 0) return "۰ ثانیه";
		const parts: string[] = [];
		for (const [label, seconds] of PERSIAN_DURATION_UNITS) {
			const value = Math.floor(rest / seconds);
			if (value > 0) {
				parts.push(
					`${formatLocalizedNumber(value, lang, { useGrouping: false })} ${label}`,
				);
				rest %= seconds;
			}
			if (parts.length >= maxParts) break;
		}
		return parts.join(" و ") || "کمتر از ۱ دقیقه";
	}
	const parts: string[] = [];
	for (const [label, seconds] of LATIN_DURATION_UNITS) {
		const value = Math.floor(rest / seconds);
		if (value > 0) {
			parts.push(`${value}${label}`);
			rest %= seconds;
		}
		if (parts.length >= maxParts) break;
	}
	return parts.join(", ") || "<1H";
};

export const formatLocalizedRelativeAgo = (
	elapsedSeconds: number,
	lang?: string,
): string => {
	const safe = Math.max(0, Math.floor(elapsedSeconds));
	if (isPersianLanguage(lang)) {
		if (safe < 60) {
			return `${formatLocalizedNumber(safe, lang, { useGrouping: false })} ثانیه پیش`;
		}
		return `${formatLocalizedDuration(safe, lang, 2)} پیش`;
	}
	if (safe < 60) return `${safe}s ago`;
	let rest = safe;
	const parts: string[] = [];
	const units: ReadonlyArray<readonly [string, number]> = [
		["Y", 365 * DAY_SECONDS],
		["M", 30 * DAY_SECONDS],
		["D", DAY_SECONDS],
		["H", HOUR_SECONDS],
		["m", MINUTE_SECONDS],
	];
	for (const [label, seconds] of units) {
		const value = Math.floor(rest / seconds);
		if (value > 0) {
			parts.push(`${value}${label}`);
			rest %= seconds;
		}
		if (parts.length === 2) break;
	}
	return `${parts.join(", ")} ago`;
};

export const formatLocalizedDateTime = (
	raw: string | number | null | undefined,
	lang?: string,
	options?: { isUnixSeconds?: boolean; includeTime?: boolean },
): string | null => {
	if (raw === null || raw === undefined || raw === "") return null;
	let date: Date;
	if (typeof raw === "number") {
		if (!Number.isFinite(raw) || raw <= 0) return null;
		date = new Date(options?.isUnixSeconds ? raw * 1000 : raw);
	} else {
		const unix = parseServerTimeToUnix(raw);
		if (unix !== null) {
			date = new Date(unix * 1000);
		} else {
			date = new Date(raw);
		}
	}
	if (Number.isNaN(date.getTime())) return null;
	const includeTime = options?.includeTime !== false;
	const fa = isPersianLanguage(lang);
	const formatOptions: Intl.DateTimeFormatOptions = {
		year: "numeric",
		month: "2-digit",
		day: "2-digit",
		...(includeTime
			? {
					hour: "2-digit",
					minute: "2-digit",
					hour12: false,
				}
			: {}),
		...(fa ? { timeZone: "Asia/Tehran" } : {}),
		numberingSystem: fa ? "arabext" : "latn",
	};
	const formatted = new Intl.DateTimeFormat(
		fa ? "fa-IR-u-ca-persian" : "en-CA",
		formatOptions,
	).format(date);
	return formatted.replace(",", "").replace(/\s+/g, " ").trim();
};

export const formatLocalizedDaysCount = (
	days: number,
	lang?: string,
): string => {
	const safe = Math.max(0, Math.floor(days));
	const num = formatLocalizedNumber(safe, lang, { useGrouping: false });
	if (isPersianLanguage(lang)) return `${num} روز`;
	return safe === 1 ? "1 day" : `${num} days`;
};

export const formatLocalizedShortDay = (
	days: number,
	lang?: string,
): string => {
	const safe = Math.max(0, Math.floor(days));
	if (isPersianLanguage(lang)) {
		return `${formatLocalizedNumber(safe, lang, { useGrouping: false })} روز`;
	}
	return `${safe}D`;
};

export const formatLocalizedTime = (date: Date, lang?: string): string => {
	const fa = isPersianLanguage(lang);
	return new Intl.DateTimeFormat(fa ? "fa-IR" : "en-US", {
		hour: "2-digit",
		minute: "2-digit",
		second: "2-digit",
		hour12: false,
		numberingSystem: fa ? "arabext" : "latn",
	}).format(date);
};

export const formatLocalizedChartDate = (
	raw: string,
	granularity: "day" | "hour",
	lang?: string,
	axis = false,
): string => {
	if (!raw) return "";
	const unix = parseServerTimeToUnix(raw);
	const date = unix !== null ? new Date(unix * 1000) : new Date(raw);
	if (Number.isNaN(date.getTime())) return raw;
	const fa = isPersianLanguage(lang);
	if (fa) {
		const options: Intl.DateTimeFormatOptions = axis
			? granularity === "hour"
				? {
						hour: "2-digit",
						minute: "2-digit",
						hour12: false,
						timeZone: "Asia/Tehran",
						numberingSystem: "arabext",
					}
				: {
						month: "2-digit",
						day: "2-digit",
						timeZone: "Asia/Tehran",
						numberingSystem: "arabext",
					}
			: granularity === "hour"
				? {
						month: "2-digit",
						day: "2-digit",
						hour: "2-digit",
						minute: "2-digit",
						hour12: false,
						timeZone: "Asia/Tehran",
						numberingSystem: "arabext",
					}
				: {
						year: "numeric",
						month: "2-digit",
						day: "2-digit",
						timeZone: "Asia/Tehran",
						numberingSystem: "arabext",
					};
		return new Intl.DateTimeFormat("fa-IR-u-ca-persian", options)
			.format(date)
			.replace(",", "")
			.replace(/\s+/g, " ")
			.trim();
	}
	const options: Intl.DateTimeFormatOptions = axis
		? granularity === "hour"
			? { hour: "2-digit", minute: "2-digit", hour12: false }
			: { month: "2-digit", day: "2-digit" }
		: granularity === "hour"
			? {
					month: "2-digit",
					day: "2-digit",
					hour: "2-digit",
					minute: "2-digit",
					hour12: false,
				}
			: { year: "numeric", month: "2-digit", day: "2-digit" };
	return new Intl.DateTimeFormat("en-CA", options)
		.format(date)
		.replace(",", "")
		.replace(/\s+/g, " ")
		.trim();
};

export const formatLocalizedNumberForLocaleText = (
	value: number,
	lang?: string,
): string => formatLocalizedNumber(value, lang, { useGrouping: false });
