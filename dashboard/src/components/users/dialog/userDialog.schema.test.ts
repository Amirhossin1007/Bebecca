import type { TFunction } from "i18next";
import { describe, expect, it } from "vitest";
import {
	BYTES_PER_GB,
	getDefaultUserFormValues,
	isDecimalDraft,
	normalizeDigits,
	parseDecimalInput,
} from "./userDialog.helpers";
import { buildUserDialogSchema } from "./userDialog.schema";

const mockT = ((key: string) => `i18n:${key}`) as unknown as TFunction;

describe("userDialog helpers and localized Zod schema", () => {
	it("normalizes Persian and Arabic digits in numeric helpers", () => {
		expect(normalizeDigits("۱۲۳٫۵")).toBe("123٫5");
		expect(parseDecimalInput("۱۲٫۵")).toBe(12.5);
		expect(parseDecimalInput("٣٠")).toBe(30);
		expect(isDecimalDraft("۳۰.۵")).toBe(true);
		expect(isDecimalDraft("abc")).toBe(false);
	});

	it("validates create payloads and returns localized translation keys", () => {
		const schema = buildUserDialogSchema(false, mockT);
		const defaults = getDefaultUserFormValues();

		const badUser = schema.safeParse({
			...defaults,
			status: "active",
			username: "a",
			data_limit: "2.5",
		});
		expect(badUser.success).toBe(false);
		if (!badUser.success) {
			expect(badUser.error.issues[0]?.message).toBe(
				"i18n:userDialog.validation.username",
			);
		}

		const badOnHold = schema.safeParse({
			...defaults,
			status: "on_hold",
			username: "valid_user",
			on_hold_expire_duration: null,
			data_limit: "0",
		});
		expect(badOnHold.success).toBe(false);
		if (!badOnHold.success) {
			expect(badOnHold.error.issues[0]?.message).toBe(
				"i18n:userDialog.validation.onHoldDurationRequired",
			);
		}

		const validOnHold = schema.safeParse({
			...defaults,
			status: "on_hold",
			username: "valid_user",
			on_hold_expire_duration: "۳۰",
			data_limit: "۱۰",
		});
		expect(validOnHold.success).toBe(true);
		if (validOnHold.success && validOnHold.data.status === "on_hold") {
			expect(validOnHold.data.on_hold_expire_duration).toBe(30 * 86400);
			expect(validOnHold.data.data_limit).toBe(10 * BYTES_PER_GB);
		}
	});
});
