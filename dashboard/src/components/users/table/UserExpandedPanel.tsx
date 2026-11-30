import { DeleteConfirmDialog } from "components/dialogs/ConfirmDialog";
import type {
	DataTableColumn,
	DataTableRowAction,
	RowActionItem,
} from "components/ui";
import { Button } from "components/ui/button";
import { cn } from "lib/cn";
import { Check, Pencil, Trash2 } from "lucide-react";
import { type FC, useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import type { UserListItem } from "types/User";
import { toMenuItems } from "./UserRowActionButtons";

type UserExpandedPanelProps = {
	user: UserListItem;
	columns: DataTableColumn<UserListItem>[];
	hiddenColumnIds?: Set<string>;
	compactActions?: boolean;
	rowActions: DataTableRowAction<UserListItem>[];
	variant: "desktop" | "mobile";
	dir?: "rtl" | "ltr";
	onEdit?: () => void;
	onDelete?: () => Promise<void>;
};

const ROW_HEADER_IDS = new Set(["username", "online", "status"]);
const COPY_ACTION_IDS = new Set(["copy-subscription", "copy-configs"]);
const ACCESS_ACTION_IDS = new Set([
	"copy-subscription",
	"copy-configs",
	"qr",
]);
const OPERATIONAL_ACTION_IDS = new Set([
	"get-ips",
	"disable",
	"enable",
	"reset",
	"revoke",
]);

export const UserExpandedPanel: FC<UserExpandedPanelProps> = ({
	user,
	columns,
	hiddenColumnIds,
	compactActions = false,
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
			columns.filter((column) => {
				if (ROW_HEADER_IDS.has(column.id)) return false;
				if (column.id === "admin" && !user.admin_username) return false;
				if (isMobile) {
					return column.mobileVisible !== false || column.id === "id";
				}
				return (
					column.desktopVisible === false ||
					Boolean(hiddenColumnIds?.has(column.id))
				);
			}),
		[columns, hiddenColumnIds, isMobile, user.admin_username],
	);

	const {
		editAction,
		accessActions,
		operationalActions,
		deleteAction,
		hasFallbackDelete,
	} = useMemo(() => {
		const items = toMenuItems(rowActions, user);
		const byId = new Map(items.map((item) => [item.id, item]));

		const resolvedEdit =
			byId.get("edit") ??
			(onEdit
				? {
						id: "edit",
						label: t("userDialog.editUser"),
						icon: <Pencil className="size-4" />,
						onClick: onEdit,
					}
				: undefined);

		const resolvedAccess = ["copy-subscription", "copy-configs", "qr"].flatMap(
			(id) => {
				const item = byId.get(id);
				return item && ACCESS_ACTION_IDS.has(item.id) ? [item] : [];
			},
		);

		const resolvedOperational = [
			"get-ips",
			"disable",
			"enable",
			"reset",
			"revoke",
		].flatMap((id) => {
			const item = byId.get(id);
			return item && OPERATIONAL_ACTION_IDS.has(item.id) ? [item] : [];
		});

		let fallbackDelete = false;
		let resolvedDelete = byId.get("delete");
		if (!resolvedDelete && onDelete) {
			fallbackDelete = true;
			resolvedDelete = {
				id: "delete",
				label: t("deleteUser.title"),
				icon: <Trash2 className="size-4" />,
				isDanger: true,
				onClick: () => {
					void onDelete();
				},
			};
		}

		return {
			editAction: resolvedEdit,
			accessActions: resolvedAccess,
			operationalActions: resolvedOperational,
			deleteAction: resolvedDelete,
			hasFallbackDelete: fallbackDelete,
		};
	}, [onDelete, onEdit, rowActions, t, user]);

	const triggerAction = (action: RowActionItem) => {
		if (COPY_ACTION_IDS.has(action.id)) {
			setCopiedActionId(action.id);
		}
		action.onClick?.();
	};

	const renderButton = (
		action: RowActionItem,
		options?: {
			primary?: boolean;
			danger?: boolean;
			className?: string;
		},
	) => {
		const isCopied = copiedActionId === action.id;
		const labelText = isCopied ? t("copied") : String(action.label);

		return (
			<Button
				key={action.id}
				type="button"
				variant="outline"
				size="sm"
				disabled={action.disabled}
				title={labelText}
				aria-label={labelText}
				onClick={
					options?.danger && hasFallbackDelete
						? undefined
						: () => triggerAction(action)
				}
				className={cn(
					"min-w-0 gap-1.5 font-medium shadow-none transition-[background-color,border-color,color,transform] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] select-none active:scale-[0.98]",
					isMobile
						? "min-h-11 rounded-[10px] px-3 text-xs"
						: "h-8 rounded-[10px] px-2.5 text-xs",
					options?.primary
						? "border-panel-accent/40 bg-panel-accent/[0.08] font-semibold text-panel-accent min-[769px]:hover:border-panel-accent/60 min-[769px]:hover:bg-panel-accent/[0.14] min-[769px]:hover:text-panel-accent"
						: options?.danger
							? "border-destructive/30 bg-transparent text-red-700 dark:text-red-400 min-[769px]:hover:border-destructive/50 min-[769px]:hover:bg-panel-danger/10"
							: "border-panel-border/80 bg-panel-surface text-panel-text-secondary min-[769px]:hover:border-panel-border-strong min-[769px]:hover:bg-panel-elevated min-[769px]:hover:text-panel-text",
					isCopied &&
						"border-emerald-500/45 bg-emerald-500/[0.08] text-emerald-700 dark:text-emerald-400",
					options?.className,
				)}
			>
				<span
					aria-hidden="true"
					className="inline-flex size-3.5 shrink-0 items-center justify-center [&>svg]:size-3.5"
				>
					{isCopied ? <Check /> : action.icon}
				</span>
				<span className="truncate">{labelText}</span>
			</Button>
		);
	};

	const renderDeleteButton = (className?: string) => {
		if (!deleteAction) return null;
		const button = renderButton(deleteAction, {
			danger: true,
			className,
		});
		if (!hasFallbackDelete) return button;
		return (
			<DeleteConfirmDialog
				description={t("deleteUser.prompt", {
					username: user.username,
				})}
				onConfirm={() => onDelete?.() ?? Promise.resolve()}
			>
				{button}
			</DeleteConfirmDialog>
		);
	};

	const hasFooter = isMobile
		? Boolean(
				editAction ||
					accessActions.length > 0 ||
					operationalActions.length > 0 ||
					deleteAction,
			)
		: Boolean(
				operationalActions.length > 0 ||
					(compactActions &&
						(accessActions.length > 0 || editAction || deleteAction)),
			);

	return (
		<div
			dir={dir}
			data-slot={isMobile ? "user-expanded-mobile" : "user-expanded-row"}
			className={cn(
				"flex flex-col border-t border-panel-border/65 bg-panel-elevated/25",
				isMobile ? "gap-3 px-3.5 py-3" : "gap-3.5 px-4 py-3.5 sm:px-5 sm:py-4",
			)}
		>
			{detailColumns.length > 0 && (
				<dl
					className={cn(
						"m-0 grid",
						isMobile
							? "grid-cols-2 gap-x-4 gap-y-2.5"
							: "grid-cols-2 gap-x-6 gap-y-3 sm:grid-cols-[repeat(auto-fill,minmax(150px,1fr))]",
					)}
				>
					{detailColumns.map((column) => (
						<div
							key={column.id}
							className={cn(
								"flex min-w-0 flex-col gap-0.5",
								column.id === "tags" && isMobile && "col-span-2",
							)}
						>
							<dt className="truncate text-start text-[11px] font-medium leading-tight text-panel-text-muted">
								{column.mobileMetaLabel ?? column.mobileLabel ?? column.header}
							</dt>
							<dd className="m-0 min-w-0 text-start text-[13px] font-medium text-panel-text">
								{column.mobileDetailCell?.(user) ?? column.cell?.(user)}
							</dd>
						</div>
					))}
				</dl>
			)}

			{hasFooter && (
				<fieldset
					onClick={(event) => event.stopPropagation()}
					onKeyDown={(event) => event.stopPropagation()}
					className={cn(
						"m-0 border-0 p-0",
						detailColumns.length > 0 &&
							"border-t border-panel-border/55 pt-3",
					)}
				>
					{isMobile ? (
						<div className="flex flex-col gap-2">
							{editAction
								? renderButton(editAction, {
										primary: true,
										className: "w-full justify-center",
									})
								: null}

							{accessActions.length > 0 ? (
								<div className="grid grid-cols-3 gap-1.5">
									{accessActions.map((action) => renderButton(action))}
								</div>
							) : null}

							{operationalActions.length > 0 ? (
								<div className="grid grid-cols-2 gap-1.5">
									{operationalActions.map((action, index) =>
										renderButton(action, {
											className:
												operationalActions.length % 2 === 1 &&
												index === operationalActions.length - 1
													? "col-span-2"
													: undefined,
										}),
									)}
								</div>
							) : null}

							{renderDeleteButton("w-full justify-center")}
						</div>
					) : (
						<div className="flex flex-wrap items-center justify-between gap-2">
							<div className="flex flex-wrap items-center gap-1.5">
								{operationalActions.map((action) => renderButton(action))}
							</div>
							{compactActions ? (
								<div className="flex flex-wrap items-center gap-1.5">
									{accessActions.map((action) => renderButton(action))}
									{editAction
										? renderButton(editAction, { primary: true })
										: null}
									{renderDeleteButton()}
								</div>
							) : null}
						</div>
					)}
				</fieldset>
			)}
		</div>
	);
};
