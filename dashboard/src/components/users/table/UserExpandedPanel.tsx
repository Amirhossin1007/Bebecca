import { DeleteConfirmDialog } from "components/dialogs/ConfirmDialog";
import type {
	DataTableColumn,
	DataTableRowAction,
	RowActionItem,
} from "components/ui";
import { Button } from "components/ui/button";
import {
	groupRowActions,
	orderRowActions,
} from "components/ui/DataTableRowActions";
import { UserAdminChip } from "components/users";
import { cn } from "lib/cn";
import { Check, Pencil, Trash2 } from "lucide-react";
import { type FC, Fragment, useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import type { UserListItem } from "types/User";
import { toMenuItems } from "./UserRowActionButtons";
import { UserPresence, UserStatusLabel } from "./UserTableCells";

type UserExpandedPanelProps = {
	user: UserListItem;
	columns: DataTableColumn<UserListItem>[];
	hiddenColumnIds?: Set<string>;
	rowActions: DataTableRowAction<UserListItem>[];
	variant: "desktop" | "mobile";
	dir?: "rtl" | "ltr";
	onEdit?: () => void;
	onDelete?: () => Promise<void>;
};

const HEADER_COLUMN_IDS = new Set([
	"username",
	"id",
	"online",
	"status",
	"admin",
]);

const COPY_ACTION_IDS = new Set(["copy-subscription", "copy-configs"]);

export const UserExpandedPanel: FC<UserExpandedPanelProps> = ({
	user,
	columns,
	hiddenColumnIds,
	rowActions,
	variant,
	dir,
	onEdit,
	onDelete,
}) => {
	const { t } = useTranslation();
	const isMobile = variant === "mobile";
	const [copiedActionId, setCopiedActionId] = useState<string | null>(null);

	useEffect(() => {
		if (!copiedActionId) return undefined;
		const timer = window.setTimeout(() => setCopiedActionId(null), 1200);
		return () => window.clearTimeout(timer);
	}, [copiedActionId]);

	const detailColumns = useMemo(
		() =>
			columns.filter(
				(column) =>
					!HEADER_COLUMN_IDS.has(column.id) &&
					(isMobile
						? column.mobileVisible !== false
						: column.mobileVisible !== false ||
							hiddenColumnIds?.has(column.id)),
			),
		[columns, hiddenColumnIds, isMobile],
	);

	const { actionGroups, dangerAction, hasFallbackDelete } = useMemo(() => {
		const mapped = toMenuItems(rowActions, user);
		const byId = new Set(mapped.map((item) => item.id));
		if (!byId.has("edit") && onEdit) {
			mapped.unshift({
				id: "edit",
				section: "manage",
				label: t("userDialog.editUser"),
				icon: <Pencil className="size-4" />,
				onClick: onEdit,
			});
		}
		let usedFallbackDelete = false;
		if (!byId.has("delete") && onDelete) {
			usedFallbackDelete = true;
			mapped.push({
				id: "delete",
				section: "danger",
				label: t("deleteUser.title"),
				icon: <Trash2 className="size-4" />,
				isDanger: true,
				onClick: () => {
					void onDelete();
				},
			});
		}
		const ordered = orderRowActions(mapped);
		const danger = ordered.find((item) => item.id === "delete" || item.isDanger);
		const regular = ordered.filter((item) => item !== danger);
		return {
			actionGroups: groupRowActions(regular),
			dangerAction: danger,
			hasFallbackDelete: usedFallbackDelete,
		};
	}, [onDelete, onEdit, rowActions, t, user]);

	const handleActionClick = (action: RowActionItem) => {
		if (COPY_ACTION_IDS.has(action.id)) {
			setCopiedActionId(action.id);
		}
		action.onClick?.();
	};

	const renderActionButton = (action: RowActionItem, fullWidth = false) => {
		const isCopied = copiedActionId === action.id;
		const labelText = isCopied ? t("copied") : String(action.label);
		const isPrimaryEdit = action.id === "edit";

		return (
			<Button
				key={action.id}
				type="button"
				variant="outline"
				size="sm"
				disabled={action.disabled}
				title={labelText}
				aria-label={labelText}
				onClick={() => handleActionClick(action)}
				className={cn(
					"min-w-0 gap-1.5 border font-medium shadow-2xs transition-[background-color,border-color,color,transform] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] select-none active:scale-[0.98]",
					isMobile
						? "min-h-11 rounded-[12px] px-3 text-xs sm:text-[13px]"
						: "h-8.5 rounded-[10px] px-2.5 text-xs",
					fullWidth && "col-span-2",
					isPrimaryEdit
						? "border-panel-accent/40 bg-panel-accent/[0.08] font-semibold text-panel-accent min-[769px]:hover:border-panel-accent/60 min-[769px]:hover:bg-panel-accent/[0.14] min-[769px]:hover:text-panel-accent"
						: "border-panel-border/80 bg-panel-surface text-panel-text-secondary min-[769px]:hover:border-panel-border-strong min-[769px]:hover:bg-panel-elevated min-[769px]:hover:text-panel-text",
					isCopied &&
						"border-emerald-500/45 bg-emerald-500/[0.08] text-emerald-700 dark:text-emerald-400",
				)}
			>
				<span
					aria-hidden="true"
					className={cn(
						"inline-flex shrink-0 items-center justify-center",
						isMobile
							? "size-4 [&>svg]:size-4"
							: "size-3.5 [&>svg]:size-3.5",
					)}
				>
					{isCopied ? <Check /> : action.icon}
				</span>
				<span className="truncate">{labelText}</span>
			</Button>
		);
	};

	const deleteButton = dangerAction ? (
		<Button
			key={dangerAction.id}
			type="button"
			variant="outline"
			size="sm"
			disabled={dangerAction.disabled}
			title={String(dangerAction.label)}
			aria-label={String(dangerAction.label)}
			onClick={hasFallbackDelete ? undefined : () => dangerAction.onClick?.()}
			className={cn(
				"gap-1.5 border border-destructive/35 bg-panel-surface font-medium text-red-700 shadow-2xs transition-[background-color,border-color,transform] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] select-none active:scale-[0.98] dark:text-red-400 min-[769px]:hover:border-destructive/55 min-[769px]:hover:bg-panel-danger/12",
				isMobile
					? "min-h-11 w-full justify-center rounded-[12px] px-3 text-[13px]"
					: "h-8.5 shrink-0 rounded-[10px] px-2.5 text-xs",
			)}
		>
			<span
				aria-hidden="true"
				className={cn(
					"inline-flex shrink-0 items-center justify-center",
					isMobile
						? "size-4 [&>svg]:size-4"
						: "size-3.5 [&>svg]:size-3.5",
				)}
			>
				{dangerAction.icon}
			</span>
			<span className="truncate">{dangerAction.label}</span>
		</Button>
	) : null;

	return (
		<div
			dir={dir}
			data-slot={isMobile ? "user-expanded-mobile" : "user-expanded-row"}
			className={cn(
				"flex flex-col",
				isMobile
					? "gap-3 border-t border-panel-border/80 bg-panel-main/45 p-3.5"
					: "gap-3.5 rounded-[16px] border border-panel-border/80 bg-panel-main/45 p-3.5 sm:p-4",
			)}
		>
			<div className="flex flex-wrap items-center justify-between gap-2 border-b border-panel-border/65 pb-3">
				<div className="flex min-w-0 flex-wrap items-center gap-2">
					<span
						dir="ltr"
						className="min-w-0 break-all text-sm font-bold leading-snug text-panel-text [unicode-bidi:isolate]"
					>
						{user.username}
					</span>
					<span
						dir="ltr"
						className="inline-flex shrink-0 items-center rounded-[8px] border border-panel-border/75 bg-panel-surface px-2 py-0.5 text-[11px] font-medium text-panel-text-muted rb-tabular tabular-nums [unicode-bidi:isolate]"
					>
						#{user.id}
					</span>
				</div>
				<div className="flex shrink-0 flex-wrap items-center gap-2">
					<UserPresence user={user} />
					<UserStatusLabel
						status={user.status}
						className="rounded-[12px] border border-panel-border/60 bg-panel-surface px-2.5 py-0.5 text-xs"
					/>
					<UserAdminChip adminUsername={user.admin_username} />
				</div>
			</div>

			<div
				className={cn(
					"grid",
					isMobile
						? "grid-cols-2 gap-2"
						: "grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-5",
				)}
			>
				{detailColumns.map((column) => (
					<div
						key={column.id}
						className={cn(
							"flex min-w-0 flex-col justify-between gap-1.5 rounded-[12px] border border-panel-border/55 bg-panel-surface px-3 py-2",
							column.id === "tags" &&
								(isMobile ? "col-span-2" : "col-span-2 sm:col-span-2 lg:col-span-1"),
						)}
					>
						<span className="truncate text-start text-[11px] font-medium leading-tight text-panel-text-muted">
							{column.mobileMetaLabel ?? column.mobileLabel ?? column.header}
						</span>
						<div className="min-w-0 text-start text-[13px] font-medium text-panel-text">
							{column.mobileDetailCell?.(user) ?? column.cell?.(user)}
						</div>
					</div>
				))}
			</div>

			{(actionGroups.length > 0 || dangerAction) && (
				<fieldset
					onClick={(event) => event.stopPropagation()}
					onKeyDown={(event) => event.stopPropagation()}
					className="m-0 border-0 border-t border-panel-border/65 p-0 pt-3"
				>
					{isMobile ? (
						<div className="flex flex-col gap-2">
							{actionGroups.map((group, groupIndex) => (
								<div
									key={group.map((item) => item.id).join("-")}
									className={cn(
										"grid grid-cols-2 gap-1.5",
										groupIndex > 0 && "border-t border-panel-border/45 pt-2",
									)}
								>
									{group.map((action, index) =>
										renderActionButton(
											action,
											group.length % 2 === 1 && index === group.length - 1,
										),
									)}
								</div>
							))}
							{deleteButton ? (
								<div className="border-t border-panel-border/45 pt-2">
									{hasFallbackDelete ? (
										<DeleteConfirmDialog
											description={t("deleteUser.prompt", {
												username: user.username,
											})}
											onConfirm={() => onDelete?.() ?? Promise.resolve()}
										>
											{deleteButton}
										</DeleteConfirmDialog>
									) : (
										deleteButton
									)}
								</div>
							) : null}
						</div>
					) : (
						<div className="flex flex-wrap items-center justify-between gap-2">
							<div className="flex flex-wrap items-center gap-1.5">
								{actionGroups.map((group, groupIndex) => (
									<Fragment key={group.map((item) => item.id).join("-")}>
										{groupIndex > 0 ? (
											<span
												aria-hidden="true"
												className="mx-0.5 hidden h-5 w-px bg-panel-border/75 sm:inline-block"
											/>
										) : null}
										{group.map((action) => renderActionButton(action))}
									</Fragment>
								))}
							</div>
							{deleteButton ? (
								hasFallbackDelete ? (
									<DeleteConfirmDialog
										description={t("deleteUser.prompt", {
											username: user.username,
										})}
										onConfirm={() => onDelete?.() ?? Promise.resolve()}
									>
										{deleteButton}
									</DeleteConfirmDialog>
								) : (
									deleteButton
								)
							) : null}
						</div>
					)}
				</fieldset>
			)}
		</div>
	);
};
