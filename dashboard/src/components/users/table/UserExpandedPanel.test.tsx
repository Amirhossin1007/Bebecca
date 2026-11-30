import type { DataTableColumn, DataTableRowAction } from "components/ui";
import * as React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import type { UserListItem } from "types/User";
import { describe, expect, it } from "vitest";
import { UserExpandedPanel } from "./UserExpandedPanel";

Object.assign(globalThis, { React });

const sampleUser: UserListItem = {
	id: 5219,
	username: "ventov2ray_2116",
	status: "active",
	used_traffic: 6_500_000,
	lifetime_used_traffic: 6_500_000,
	created_at: "2026-10-01T00:00:00Z",
	expire: null,
	data_limit: 1024 ** 3,
	data_limit_reset_strategy: "no_reset",
	is_online: false,
	service_id: 1,
	service_name: "Test-Tunnel",
	admin_username: "jadid",
	subscription_url: "/sub/token",
	subscription_urls: {},
};

const sampleColumns: DataTableColumn<UserListItem>[] = [
	{
		id: "username",
		header: "Username",
		cell: (user) => <span>{user.username}</span>,
	},
	{
		id: "id",
		header: "User ID",
		mobileVisible: false,
		cell: (user) => <span>#{user.id}</span>,
	},
	{
		id: "used_traffic",
		header: "Traffic",
		cell: () => <span>6.36 MB / 1 GB</span>,
	},
	{
		id: "service",
		header: "Service",
		mobileVisible: true,
		cell: (user) => <span>{user.service_name}</span>,
	},
	{
		id: "admin",
		header: "Admin",
		desktopVisible: false,
		mobileVisible: true,
		cell: (user) => <span>{user.admin_username}</span>,
	},
];

const sampleActions: DataTableRowAction<UserListItem>[] = [
	{ id: "edit", section: "manage", label: "Edit user", onClick: () => {} },
	{
		id: "copy-subscription",
		section: "access",
		label: "Copy Subscription Link",
		onClick: () => {},
	},
	{
		id: "copy-configs",
		section: "access",
		label: "Copy Configs",
		onClick: () => {},
	},
	{ id: "qr", section: "access", label: "QR Code", onClick: () => {} },
	{
		id: "usage-history",
		section: "inspect",
		label: "Usage history",
		onClick: () => {},
	},
	{
		id: "get-ips",
		section: "inspect",
		label: "View IP addresses",
		onClick: () => {},
	},
	{
		id: "disable",
		section: "lifecycle",
		label: "Disable user",
		onClick: () => {},
	},
	{ id: "reset", section: "lifecycle", label: "Reset usage", onClick: () => {} },
	{
		id: "revoke",
		section: "lifecycle",
		label: "Revoke subscription",
		onClick: () => {},
	},
	{
		id: "delete",
		section: "danger",
		label: "Delete user",
		isDanger: true,
		onClick: () => {},
	},
];

describe("UserExpandedPanel", () => {
	it("shows complete user stats and operational actions on wide desktop", () => {
		const markup = renderToStaticMarkup(
			<UserExpandedPanel
				user={sampleUser}
				columns={sampleColumns}
				hiddenColumnIds={new Set(["id"])}
				rowActions={sampleActions}
				variant="desktop"
			/>,
		);

		expect(markup).toContain("<dl");
		expect(markup).toContain("#5219");
		expect(markup).toContain("Test-Tunnel");
		expect(markup).toContain("6.36 MB / 1 GB");
		expect(markup).toContain("jadid");
		expect(markup).toContain("userDialog.periodicUsageReset");
		expect(markup).toContain("Usage history");
		expect(markup).toContain("View IP addresses");
		expect(markup.indexOf("Usage history")).toBeLessThan(
			markup.indexOf("View IP addresses"),
		);
		expect(markup).toContain("Disable user");
		expect(markup).toContain("Reset usage");
		expect(markup).toContain("Revoke subscription");
		expect(markup).not.toContain("Copy Subscription Link");
		expect(markup).not.toContain("Edit user");
		expect(markup).not.toContain("Delete user");
	});

	it("exposes quick access, edit, and color-safe delete buttons in compact desktop and mobile modes", () => {
		const compactDesktop = renderToStaticMarkup(
			<UserExpandedPanel
				user={sampleUser}
				columns={sampleColumns}
				compactActions
				rowActions={sampleActions}
				variant="desktop"
			/>,
		);
		expect(compactDesktop).toContain("Copy Subscription Link");
		expect(compactDesktop).toContain("Edit user");
		expect(compactDesktop).toContain("Delete user");
		expect(compactDesktop).toContain("min-[769px]:hover:text-red-700");

		const mobile = renderToStaticMarkup(
			<UserExpandedPanel
				user={{ ...sampleUser, admin_username: null }}
				columns={sampleColumns}
				rowActions={sampleActions}
				variant="mobile"
			/>,
		);
		expect(mobile).toContain("Test-Tunnel");
		expect(mobile).not.toContain(">Admin<");
		expect(mobile).toContain("Edit user");
		expect(mobile).toContain("Copy Subscription Link");
		expect(mobile).toContain("View IP addresses");
		expect(mobile).toContain("Delete user");
	});
});
