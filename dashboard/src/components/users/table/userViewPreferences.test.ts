import { describe, expect, it } from "vitest";
import {
	defaultUserView,
	getAllowedUserViewFields,
	getAutoDesktopOptionalFields,
	normalizeUserView,
	resolveActiveDesktopOptionalFields,
} from "./userViewPreferences";

describe("userViewPreferences", () => {
	const allAllowed = getAllowedUserViewFields(true, true);

	it("returns responsive Auto columns by viewport width", () => {
		expect(getAutoDesktopOptionalFields(1024, allAllowed)).toEqual([]);
		expect(getAutoDesktopOptionalFields(1280, allAllowed)).toEqual(["service"]);
		expect(getAutoDesktopOptionalFields(1440, allAllowed)).toEqual([
			"service",
			"speed",
			"remaining_traffic",
		]);
		expect(getAutoDesktopOptionalFields(1680, allAllowed)).toEqual([
			"service",
			"speed",
			"remaining_traffic",
			"group",
			"tags",
		]);
		expect(getAutoDesktopOptionalFields(1920, allAllowed)).toEqual([
			"service",
			"speed",
			"remaining_traffic",
			"group",
			"tags",
			"lifetime_used_traffic",
			"created_at",
		]);
	});

	it("uses exact selected order in Custom mode and filters disallowed fields", () => {
		const restricted = getAllowedUserViewFields(false, false);
		const prefs = normalizeUserView({
			version: 1,
			mode: "custom",
			desktop: ["tags", "speed", "admin", "group", "tags", "unknown_col"],
			mobileExpanded: ["created_at", "remaining_traffic"],
		});
		expect(resolveActiveDesktopOptionalFields(prefs, 1920, allAllowed)).toEqual(
			["tags", "speed", "admin", "group"],
		);
		expect(resolveActiveDesktopOptionalFields(prefs, 1920, restricted)).toEqual(
			["tags", "group"],
		);
	});

	it("falls back to Auto defaults for invalid payloads", () => {
		expect(normalizeUserView(null)).toEqual(defaultUserView());
		expect(normalizeUserView({ version: 99, mode: "custom" })).toEqual(
			defaultUserView(),
		);
	});
});
