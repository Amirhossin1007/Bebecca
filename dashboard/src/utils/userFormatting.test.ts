import { describe, expect, it } from "vitest";
import {
	formatLocalizedBytes,
	formatLocalizedChartDate,
	formatLocalizedDateTime,
	formatLocalizedDuration,
	formatLocalizedId,
	formatLocalizedPercent,
	formatLocalizedRelativeAgo,
	formatLocalizedSharePercent,
	formatLocalizedShortDay,
	formatLocalizedSpeed,
	formatLocalizedSpeedLimit,
	formatLocalizedUsagePair,
} from "./userFormatting";

describe("userFormatting", () => {
	it("uses Latin digits and English units for bytes and speeds across all languages", () => {
		expect(formatLocalizedBytes(0, 2, "fa")).toBe("0 B");
		expect(formatLocalizedBytes(5 * 1024 ** 3, 2, "fa")).toBe("5 GB");
		expect(formatLocalizedBytes(4.82 * 1024 ** 3, 2, "fa")).toBe("4.82 GB");
		expect(formatLocalizedSpeed(2.5 * 1024 ** 2, "fa")).toBe("2.5 MB/s");
		expect(formatLocalizedSpeedLimit(750, "fa")).toBe("750 kbps");
		expect(formatLocalizedSpeedLimit(25000, "fa")).toBe("25 Mbps");
		expect(formatLocalizedUsagePair(4 * 1024 ** 3, 50 * 1024 ** 3, "fa")).toBe(
			"4 از 50 GB",
		);
		expect(formatLocalizedUsagePair(250 * 1024 ** 2, 5 * 1024 ** 3, "fa")).toBe(
			"250 MB از 5 GB",
		);
		expect(formatLocalizedUsagePair(4 * 1024 ** 3, null, "fa")).toBe(
			"4 GB از ∞",
		);
	});

	it("formats Persian non-byte counters, percents, ids, and short days with Persian digits", () => {
		expect(formatLocalizedId(5255, "fa")).toBe("#۵۲۵۵");
		expect(formatLocalizedPercent(42, "fa")).toBe("۴۲٪");
		expect(formatLocalizedSharePercent(1, 1000, "fa")).toBe("۰٫۱٪");
		expect(formatLocalizedShortDay(7, "fa")).toBe("۷ روز");
		expect(formatLocalizedShortDay(30, "fa")).toBe("۳۰ روز");
		expect(formatLocalizedShortDay(7, "en")).toBe("7D");
	});

	it("formats Persian durations and relative times with words and conjunction", () => {
		expect(formatLocalizedDuration(29 * 86400 + 22 * 3600, "fa")).toBe(
			"۲۹ روز و ۲۲ ساعت",
		);
		expect(formatLocalizedDuration(2 * 3600 + 14 * 60 + 31, "fa")).toBe(
			"۲ ساعت و ۱۴ دقیقه",
		);
		expect(formatLocalizedDuration(45, "fa")).toBe("۴۵ ثانیه");
		expect(formatLocalizedRelativeAgo(5 * 60, "fa")).toBe("۵ دقیقه پیش");
		expect(formatLocalizedRelativeAgo(45, "fa")).toBe("۴۵ ثانیه پیش");
	});

	it("formats Jalali timestamps and chart labels in Persian with zero Latin digits", () => {
		const formatted = formatLocalizedDateTime("2026-12-29T15:21:00Z", "fa");
		expect(formatted).toBeTruthy();
		expect(formatted).not.toMatch(/[0-9]/);
		expect(formatted).toContain("۱۴۰۵");

		const chartDay = formatLocalizedChartDate(
			"2026-12-29T00:00:00Z",
			"day",
			"fa",
			false,
		);
		expect(chartDay).not.toMatch(/[0-9]/);
		expect(chartDay).toContain("۱۴۰۵");

		const chartAxis = formatLocalizedChartDate(
			"2026-12-29T00:00:00Z",
			"day",
			"fa",
			true,
		);
		expect(chartAxis).not.toMatch(/[0-9]/);
	});

	it("preserves English formatting for non-Persian locales", () => {
		expect(formatLocalizedId(5255, "en")).toBe("#5255");
		expect(formatLocalizedPercent(42, "en")).toBe("42%");
		expect(formatLocalizedBytes(5 * 1024 ** 3, 2, "en")).toBe("5 GB");
		expect(formatLocalizedSpeedLimit(750, "en")).toBe("750 kbps");
		expect(formatLocalizedSpeedLimit(25000, "en")).toBe("25 Mbps");
		expect(formatLocalizedDuration(29 * 86400 + 22 * 3600, "en")).toBe(
			"29D, 22H",
		);
		expect(formatLocalizedUsagePair(4 * 1024 ** 3, 50 * 1024 ** 3, "en")).toBe(
			"4/50 GB",
		);
	});

	it("formats Persian timestamps using the browser timezone instead of hardcoded Tehran", () => {
		const iso = "2026-12-29T15:21:00Z";
		const expectedHour = new Intl.DateTimeFormat("fa-IR-u-ca-persian", {
			hour: "2-digit",
			minute: "2-digit",
			hour12: false,
			numberingSystem: "arabext",
		}).format(new Date(iso));
		const formatted = formatLocalizedDateTime(iso, "fa");
		expect(formatted).toContain(expectedHour);
	});
});
