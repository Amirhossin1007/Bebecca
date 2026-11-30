import { describe, expect, it } from "vitest";
import {
	groupRowActions,
	orderRowActions,
	type RowActionItem,
} from "./DataTableRowActions";

describe("DataTableRowActions helpers", () => {
	const sampleActions: RowActionItem[] = [
		{ id: "delete", label: "Delete", isDanger: true, section: "danger" },
		{ id: "disable", label: "Disable", section: "lifecycle" },
		{ id: "edit", label: "Edit", section: "manage" },
		{ id: "add-traffic", label: "Add traffic", section: "quota" },
		{ id: "get-ips", label: "Get IPs", section: "inspect" },
		{ id: "usage-history", label: "Usage history", section: "inspect" },
		{ id: "qr", label: "QR Code", section: "access" },
		{ id: "copy-link", label: "Copy Link", section: "access" },
		{ id: "reset-usage", label: "Reset usage", section: "quota" },
		{ id: "quick-edit", label: "Quick edit", section: "manage" },
		{ id: "custom-note", label: "Custom" },
	];

	it("orders actions by section priority while preserving intra-section order", () => {
		const orderedIds = orderRowActions(sampleActions).map((item) => item.id);
		expect(orderedIds).toEqual([
			"edit",
			"quick-edit",
			"qr",
			"copy-link",
			"get-ips",
			"usage-history",
			"add-traffic",
			"reset-usage",
			"disable",
			"custom-note",
			"delete",
		]);
	});

	it("groups adjacent actions by resolved section for visual dividers", () => {
		const ordered = orderRowActions(sampleActions);
		const groups = groupRowActions(ordered).map((group) =>
			group.map((item) => item.id),
		);
		expect(groups).toEqual([
			["edit", "quick-edit"],
			["qr", "copy-link"],
			["get-ips", "usage-history"],
			["add-traffic", "reset-usage"],
			["disable"],
			["custom-note"],
			["delete"],
		]);
	});

	it("infers manage and danger sections cleanly when explicit section is omitted", () => {
		const inferred = orderRowActions([
			{ id: "remove-entry", label: "Delete entry" },
			{ id: "misc-action", label: "Inspect" },
			{ id: "edit-entry", label: "Edit entry" },
		]).map((item) => item.id);

		expect(inferred).toEqual(["edit-entry", "misc-action", "remove-entry"]);
	});
});
