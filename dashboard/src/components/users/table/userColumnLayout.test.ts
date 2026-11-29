import type { DataTableColumn } from "components/ui";
import type { UserListItem } from "types/User";
import { describe, expect, it } from "vitest";
import {
	computeUnavailableUserColumnIds,
	fitUserColumnsToWidth,
} from "./userColumnLayout";

const makeColumns = (): DataTableColumn<UserListItem>[] => [
	{ id: "online", header: "Online", mobileVisible: false },
	{ id: "username", header: "Username" },
	{ id: "id", header: "ID", mobileVisible: false },
	{ id: "status", header: "Status" },
	{ id: "service", header: "Service" },
	{ id: "group", header: "Group" },
	{ id: "tags", header: "Tags" },
	{ id: "used_traffic", header: "Traffic" },
	{ id: "speed", header: "Speed" },
	{ id: "remaining_traffic", header: "Remaining" },
	{ id: "lifetime_used_traffic", header: "Lifetime" },
	{ id: "expire", header: "Expire" },
	{ id: "admin", header: "Admin", desktopVisible: false, mobileVisible: true },
];

describe("userColumnLayout", () => {
	it("prioritizes status, online, service, group, and tags ahead of id and lifetime", () => {
		const columns = makeColumns();
		const reserved = 44 + 196;

		const compactLaptop = fitUserColumnsToWidth(columns, {}, 1050, reserved).map(
			(column) => column.id,
		);
		expect(compactLaptop).toContain("status");
		expect(compactLaptop).toContain("online");
		expect(compactLaptop).toContain("service");
		expect(compactLaptop).toContain("group");
		expect(compactLaptop).not.toContain("id");
		expect(compactLaptop).not.toContain("lifetime_used_traffic");

		const mediumScreen = fitUserColumnsToWidth(columns, {}, 1180, reserved).map(
			(column) => column.id,
		);
		expect(mediumScreen).toContain("group");
		expect(mediumScreen).toContain("tags");
		expect(mediumScreen).not.toContain("id");

		const fullScreen = fitUserColumnsToWidth(columns, {}, 1600, reserved).map(
			(column) => column.id,
		);
		expect(fullScreen).toContain("id");
		expect(fullScreen).not.toContain("admin");
	});

	it("marks hidden and unrenderable columns as unavailable while keeping re-enableable ones active", () => {
		const columns = makeColumns();
		const reserved = 44 + 196;

		const unavailableAt1050 = computeUnavailableUserColumnIds(
			columns,
			{},
			1050,
			reserved,
			true,
		);
		expect(unavailableAt1050.has("group")).toBe(false);
		expect(unavailableAt1050.has("tags")).toBe(true);
		expect(unavailableAt1050.has("id")).toBe(true);
		expect(unavailableAt1050.has("admin")).toBe(true);

		const unavailableAfterHidingServiceAndOnline = computeUnavailableUserColumnIds(
			columns,
			{ service: false, online: false },
			1050,
			reserved,
			true,
		);
		expect(unavailableAfterHidingServiceAndOnline.has("service")).toBe(false);
		expect(unavailableAfterHidingServiceAndOnline.has("online")).toBe(false);
		expect(unavailableAfterHidingServiceAndOnline.has("tags")).toBe(false);

		const unavailableMobile = computeUnavailableUserColumnIds(
			columns,
			{},
			375,
			0,
			false,
		);
		expect(unavailableMobile.has("online")).toBe(true);
		expect(unavailableMobile.has("id")).toBe(true);
		expect(unavailableMobile.has("admin")).toBe(false);
		expect(unavailableMobile.has("tags")).toBe(false);
	});
});
