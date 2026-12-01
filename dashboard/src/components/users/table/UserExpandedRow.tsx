import type { DataTableColumn, DataTableRowAction } from "components/ui";
import type { FC } from "react";
import type { UserListItem } from "types/User";
import { UserExpandedPanel } from "./UserExpandedPanel";

type UserExpandedRowProps = {
	user: UserListItem;
	columns: DataTableColumn<UserListItem>[];
	hiddenColumnIds?: Set<string>;
	compactActions?: boolean;
	rowActions: DataTableRowAction<UserListItem>[];
	isRTL: boolean;
	onEdit?: () => void;
	onDelete?: () => Promise<void>;
	onRequestDelete?: () => void;
};

export const UserExpandedRow: FC<UserExpandedRowProps> = ({
	user,
	columns,
	hiddenColumnIds,
	compactActions,
	rowActions,
	isRTL,
	onEdit,
	onDelete,
	onRequestDelete,
}) => (
	<UserExpandedPanel
		user={user}
		columns={columns}
		hiddenColumnIds={hiddenColumnIds}
		compactActions={compactActions}
		rowActions={rowActions}
		variant="desktop"
		dir={isRTL ? "rtl" : "ltr"}
		onEdit={onEdit}
		onDelete={onDelete}
		onRequestDelete={onRequestDelete}
	/>
);
