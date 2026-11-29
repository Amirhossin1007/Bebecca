import type { DataTableColumn, DataTableRowAction } from "components/ui";
import { RowActionButton } from "components/ui/row-actions";
import type { FC } from "react";
import { useTranslation } from "react-i18next";
import type { UserListItem } from "types/User";
import { toMenuItems, UserRowActionButtons } from "./UserRowActionButtons";

type UserExpandedRowProps = {
	user: UserListItem;
	columns: DataTableColumn<UserListItem>[];
	hiddenColumnIds?: Set<string>;
	rowActions: DataTableRowAction<UserListItem>[];
	isRTL: boolean;
	onEdit?: () => void;
	onDelete?: () => Promise<void>;
};

export const UserExpandedRow: FC<UserExpandedRowProps> = ({
	user,
	columns,
	hiddenColumnIds,
	rowActions,
	isRTL,
	onEdit,
	onDelete,
}) => {
	const { t } = useTranslation();
	const detailColumns = columns.filter(
		(column) =>
			column.id !== "username" &&
			(column.mobileVisible !== false || hiddenColumnIds?.has(column.id)),
	);
	const availableActions = toMenuItems(rowActions, user);
	const expandedActions = [
		user.status === "disabled" ? "enable" : "disable",
		"revoke",
		"reset",
		"get-ips",
	].flatMap((id) => {
		const action = availableActions.find((item) => item.id === id);
		return action ? [action] : [];
	});

	return (
		<div
			data-slot="user-expanded-row"
			className="flex flex-col gap-3 rounded-[14px] border border-panel-border bg-panel-elevated/35 p-4 transition-[opacity,transform] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] starting:translate-y-[-4px] starting:opacity-0 motion-reduce:transition-none"
		>
			<div className="grid grid-cols-2 gap-x-6 gap-y-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5">
				<div className="flex min-w-0 flex-col gap-1">
					<span className="text-start text-xs font-medium text-panel-text-muted">
						{t("username")}
					</span>
					<p className="min-w-0 truncate text-start text-sm font-semibold text-panel-text">
						<span dir="ltr" className="inline-block max-w-full truncate [unicode-bidi:isolate]">
							{user.username}
						</span>
					</p>
				</div>
				{detailColumns.map((column) => (
					<div key={column.id} className="flex min-w-0 flex-col gap-1">
						<span className="truncate text-start text-xs font-medium text-panel-text-muted">
							{column.mobileMetaLabel ?? column.mobileLabel ?? column.header}
						</span>
						<div className="min-w-0 text-start text-sm text-panel-text">
							{column.mobileDetailCell?.(user) ?? column.cell?.(user)}
						</div>
					</div>
				))}
			</div>
			<fieldset
				onClick={(event) => event.stopPropagation()}
				onKeyDown={(event) => event.stopPropagation()}
				className="m-0 flex flex-wrap items-center justify-between gap-2 border-0 border-t border-panel-border p-0 pt-3"
			>
				<div className="flex flex-row flex-wrap items-center gap-1">
					{expandedActions.map((action) => (
						<RowActionButton
							key={action.id}
							label={String(action.label)}
							icon={action.icon}
							disabled={action.disabled}
							onClick={() => action.onClick?.()}
						/>
					))}
				</div>
				<UserRowActionButtons
					user={user}
					isRTL={isRTL}
					onEdit={onEdit}
					onDelete={onDelete}
				/>
			</fieldset>
		</div>
	);
};
