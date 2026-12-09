import type { DataTableColumn } from "components/ui";
import type { UserListItem } from "types/User";

export const USER_COLUMN_FIT_WIDTHS: Record<string, number> = {
	online: 76,
	username: 152,
	status: 96,
	service: 118,
	group: 108,
	tags: 140,
	used_traffic: 164,
	expire: 92,
	remaining_traffic: 108,
	speed: 102,
	lifetime_used_traffic: 102,
	id: 72,
};

export const USER_ESSENTIAL_COLUMN_IDS = new Set([
	"username",
	"status",
	"used_traffic",
	"expire",
]);

export const USER_OPTIONAL_FIT_ORDER = [
	"service",
	"remaining_traffic",
	"group",
	"speed",
	"online",
	"tags",
	"lifetime_used_traffic",
	"id",
] as const;

export const fitUserColumnsToWidth = (
	columns: DataTableColumn<UserListItem>[],
	visibility: Record<string, boolean>,
	availableWidth: number,
	reservedWidth: number,
): DataTableColumn<UserListItem>[] => {
	const activeDesktop = columns.filter(
		(column) =>
			column.desktopVisible !== false && visibility[column.id] !== false,
	);
	let remaining = Math.max(availableWidth - reservedWidth, 0);
	const fitted = new Set<string>();

	for (const column of activeDesktop) {
		if (USER_ESSENTIAL_COLUMN_IDS.has(column.id)) {
			fitted.add(column.id);
			remaining -= USER_COLUMN_FIT_WIDTHS[column.id] ?? 120;
		}
	}

	const byId = new Map(activeDesktop.map((column) => [column.id, column]));
	for (const columnId of USER_OPTIONAL_FIT_ORDER) {
		if (!byId.has(columnId)) continue;
		const fitWidth = USER_COLUMN_FIT_WIDTHS[columnId] ?? 120;
		if (remaining < fitWidth) break;
		fitted.add(columnId);
		remaining -= fitWidth;
	}

	return activeDesktop.filter((column) => fitted.has(column.id));
};

export const computeUnavailableUserColumnIds = (
	columns: DataTableColumn<UserListItem>[],
	visibility: Record<string, boolean>,
	availableWidth: number,
	reservedWidth: number,
	isDesktop: boolean,
): Set<string> => {
	const unavailable = new Set<string>();

	if (!isDesktop) {
		for (const column of columns) {
			if (column.id !== "username" && column.mobileVisible === false) {
				unavailable.add(column.id);
			}
		}
		return unavailable;
	}

	const currentlyShown = new Set(
		fitUserColumnsToWidth(
			columns,
			visibility,
			availableWidth,
			reservedWidth,
		).map((column) => column.id),
	);

	for (const column of columns) {
		if (column.desktopVisible === false) {
			unavailable.add(column.id);
			continue;
		}
		if (currentlyShown.has(column.id)) {
			continue;
		}
		if (visibility[column.id] === false) {
			const nextVisibility = { ...visibility, [column.id]: true };
			const wouldShow = fitUserColumnsToWidth(
				columns,
				nextVisibility,
				availableWidth,
				reservedWidth,
			).some((candidate) => candidate.id === column.id);
			if (wouldShow) continue;
		}
		unavailable.add(column.id);
	}

	return unavailable;
};
