import { describe, expect, it } from "vitest";
import {
	addJalaliMonths,
	isJalaliLeapYear,
	jalaliDayOfWeekSaturdayStart,
	jalaliMonthLength,
	toGregorianDate,
	toJalali,
} from "./jalali";

describe("jalali calendar utils", () => {
	it("converts known Gregorian dates to Jalali accurately", () => {
		expect(toJalali(new Date(2026, 2, 21))).toEqual({ jy: 1405, jm: 1, jd: 1 });
		expect(toJalali(new Date(2026, 11, 30))).toEqual({
			jy: 1405,
			jm: 10,
			jd: 9,
		});
		expect(toJalali(new Date(2025, 2, 20))).toEqual({
			jy: 1403,
			jm: 12,
			jd: 30,
		});
	});

	it("round-trips Jalali to Gregorian dates accurately", () => {
		const date = toGregorianDate(1405, 10, 9, 14, 30);
		expect(date.getFullYear()).toBe(2026);
		expect(date.getMonth()).toBe(11);
		expect(date.getDate()).toBe(30);
		expect(date.getHours()).toBe(14);
		expect(date.getMinutes()).toBe(30);
	});

	it("computes leap years, month lengths, Saturday-start weekdays, and month stepping", () => {
		expect(isJalaliLeapYear(1403)).toBe(true);
		expect(isJalaliLeapYear(1405)).toBe(false);
		expect(jalaliMonthLength(1403, 12)).toBe(30);
		expect(jalaliMonthLength(1405, 12)).toBe(29);
		expect(jalaliMonthLength(1405, 1)).toBe(31);
		expect(jalaliMonthLength(1405, 7)).toBe(30);
		expect(jalaliDayOfWeekSaturdayStart(1405, 1, 1)).toBe(0);
		expect(addJalaliMonths(1405, 12, 1)).toEqual({ jy: 1406, jm: 1 });
		expect(addJalaliMonths(1405, 1, -1)).toEqual({ jy: 1404, jm: 12 });
	});
});
