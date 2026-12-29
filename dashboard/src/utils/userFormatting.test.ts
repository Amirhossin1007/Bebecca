import { describe, expect, it } from "vitest";
import {
	formatLocalizedBytes,
	formatLocalizedDateTime,
	formatLocalizedDuration,
	formatLocalizedId,
	formatLocalizedPercent,
	formatLocalizedRelativeAgo,
	formatLocalizedSharePercent,
	formatLocalizedSpeed,
	formatLocalizedSpeedLimit,
	formatLocalizedUsagePair,
} from "./userFormatting";

describe("userFormatting", () => {
	it("formats Persian digits, units, percent, and ids with zero Latin digits", () => {
		expect(formatLocalizedId(5255, "fa")).toBe("#۵۲۵۵");
		expect(formatLocalizedPercent(42, "fa")).toBe("۴۲٪");
		expect(formatLocalizedSharePercent(1, 1000, "fa")).toBe("۰٫۱٪");
		expect(formatLocalizedBytes(0, 2, "fa")).toBe("۰ B");
		expect(formatLocalizedBytes(5 * 1024 ** 3, 2, "fa")).toBe("۵ GB");
		expect(formatLocalizedBytes(4.82 * 1024 ** 3, 2, "fa")).toBe("۴٫۸۲ GB");
		expect(formatLocalizedSpeed(2.5 * 1024 ** 2, "fa")).toBe("۲٫۵ MB/s");
		expect(formatLocalizedSpeedLimit(750, "fa")).toBe("۷۵۰ kbps");
		expect(formatLocalizedSpeedLimit(25000, "fa")).toBe("۲۵ Mbps");
		expect(formatLocalizedUsagePair(4 * 1024 ** 3, 50 * 1024 ** 3, "fa")).toBe(
			"۴ از ۵۰ GB",
		);
		expect(formatLocalizedUsagePair(250 * 1024 ** 2, 5 * 1024 ** 3, "fa")).toBe(
			"۲۵۰ MB از ۵ GB",
		);
		expect(formatLocalizedUsagePair(4 * 1024 ** 3, null, "fa")).toBe(
			"۴ GB از ∞",
		);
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

	it("formats Jalali timestamps in Persian with zero Latin digits", () => {
		const formatted = formatLocalizedDateTime("2026-12-29T15:21:00Z", "fa");
		expect(formatted).toBeTruthy();
		expect(formatted).not.toMatch(/[0-9]/);
		expect(formatted).toContain("۱۴۰۵");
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
});
