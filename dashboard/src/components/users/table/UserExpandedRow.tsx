import type { DataTableColumn, DataTableRowAction } from "components/ui";
import { Button } from "components/ui/button";
import {
	Tooltip,
	TooltipContent,
	TooltipTrigger,
} from "components/ui/tooltip";
import type { FC } from "react";
import { useTranslation } from "react-i18next";
import type { UserListItem } from "types/User";
import { toMenuItems, UserRowActionButtons } from "./UserRowActionButtons";

type UserExpandedRowProps = {
	user: UserListItem;
	columns: DataTableColumn<UserListItem>[];
	rowActions: DataTableRowAction<UserListItem>[];
	isRTL: boolean;
	onEdit?: () => void;
	onDelete?: () => Promise<void>;
};

export const UserExpandedRow: FC<UserExpandedRowProps> = ({
	user,
	columns,
	rowActions,
	isRTL,
	onEdit,
	onDelete,
}) => {
	const { t } = useTranslation();
	const detailColumns = columns.filter(
		(column) => column.id !== "username" && column.mobileVisible !== false,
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
		<div className="rb-resource-expanded">
			<div data-density="compact" className="rb-resource-details">
				<div className="rb-resource-meta">
					<span className="text-panel-text-muted">{t("username")}</span>
					<p
						dir="ltr"
						className="min-w-0 font-mono text-panel-text [unicode-bidi:isolate] rb-resource-meta-value"
					>
						{user.username}
					</p>
				</div>
				{detailColumns.map((column) => (
					<div key={column.id} className="rb-resource-meta">
						<span className="text-panel-text-muted">
							{column.mobileMetaLabel ?? column.mobileLabel ?? column.header}
						</span>
						<div className="min-w-0 text-panel-text rb-resource-meta-value">
							{column.mobileDetailCell?.(user) ?? column.cell?.(user)}
						</div>
					</div>
				))}
			</div>
			<fieldset
				onClick={(event) => event.stopPropagation()}
				onKeyDown={(event) => event.stopPropagation()}
				className="m-0 flex flex-wrap items-center justify-end gap-1 border-0 p-0 rb-resource-expanded-actions"
			>
				<div className="flex flex-row items-center gap-1 rb-expanded-user-actions">
					{expandedActions.map((action) => (
						<Tooltip key={action.id}>
							<TooltipTrigger asChild>
								<span>
									<Button
										aria-label={String(action.label)}
										disabled={action.disabled}
										onClick={() => action.onClick?.()}
										variant="ghost"
										size="sm"
										className="h-[30px] min-w-[30px] rounded-[10px] p-0 max-md:size-11"
									>
										{action.icon}
									</Button>
								</span>
							</TooltipTrigger>
							<TooltipContent>{action.label}</TooltipContent>
						</Tooltip>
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
