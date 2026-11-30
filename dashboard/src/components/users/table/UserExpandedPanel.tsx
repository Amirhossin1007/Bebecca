import { DeleteConfirmDialog } from "components/dialogs/ConfirmDialog";
import type {
	DataTableColumn,
	DataTableRowAction,
	RowActionItem,
} from "components/ui";
import { Button } from "components/ui/button";
import { resetStrategy } from "constants/UserSettings";
import { cn } from "lib/cn";
import { Check, Pencil, Trash2 } from "lucide-react";
import {
	type FC,
	type ReactNode,
	useEffect,
	useMemo,
	useState,
} from "react";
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
	"usage-history",
	"get-ips",
	"disable",
	"enable",
	"reset",
	"revoke",
]);

const DETAIL_ORDER = [
	"used_traffic",
	"remaining_traffic",
	"lifetime_used_traffic",
	"speed",
	"expire",
	"periodic_reset",
	"service",
	"group",
	"admin",
	"last_connection",
	"id",
	"tags",
] as const;

type DetailField = {
	id: string;
	label: ReactNode;
	value: ReactNode;
	wideOnMobile?: boolean;
};

export const UserExpandedPanel: FC<UserExpandedPanelProps> = ({
	user,
	columns,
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

	const detailFields = useMemo<DetailField[]>(() => {
		const byId = new Map<string, DetailField>();
		let hasTrafficColumn = false;

		for (const column of columns) {
			if (column.id === "used_traffic") {
				hasTrafficColumn = true;
			}
			if (ROW_HEADER_IDS.has(column.id)) continue;
			if (column.id === "admin" && !user.admin_username) continue;
			byId.set(column.id, {
				id: column.id,
				label: column.mobileMetaLabel ?? column.mobileLabel ?? column.header,
				value:
					column.id === "id" ? (
						<span
							dir="ltr"
							className="inline-block font-medium rb-tabular tabular-nums [unicode-bidi:isolate]"
						>
							#{user.id}
						</span>
					) : (
						(column.mobileDetailCell?.(user) ?? column.cell?.(user))
					),
				wideOnMobile: column.id === "tags",
			});
		}

		if (hasTrafficColumn) {
			const matched = resetStrategy.find(
				(item) => item.value === (user.data_limit_reset_strategy ?? "no_reset"),
			);
			const strategyLabel = matched
				? t(`userDialog.resetStrategy${matched.title}`)
				: t("userDialog.resetStrategyNo");
			byId.set("periodic_reset", {
				id: "periodic_reset",
				label: t("userDialog.periodicUsageReset"),
				value: <span className="truncate">{strategyLabel}</span>,
			});
		}

		const ordered: DetailField[] = [];
		for (const id of DETAIL_ORDER) {
			const entry = byId.get(id);
			if (entry) {
				ordered.push(entry);
				byId.delete(id);
			}
		}
		for (const extra of byId.values()) {
			ordered.push(extra);
		}
		return ordered;
	}, [columns, t, user]);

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
			"usage-history",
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

		const stateClasses = isCopied
			? "border-emerald-500/45 bg-emerald-500/12 text-emerald-700 dark:border-emerald-400/45 dark:bg-emerald-500/15 dark:text-emerald-300 min-[769px]:hover:border-emerald-500/60 min-[769px]:hover:bg-emerald-500/18 min-[769px]:hover:text-emerald-700 dark:min-[769px]:hover:text-emerald-300"
			: options?.danger
				? "border-red-500/35 bg-red-500/[0.06] text-red-700 dark:border-red-400/35 dark:bg-red-500/[0.08] dark:text-red-400 min-[769px]:hover:border-red-500/55 min-[769px]:hover:bg-red-500/15 min-[769px]:hover:text-red-700 dark:min-[769px]:hover:text-red-300"
				: options?.primary
					? "border-panel-accent/40 bg-panel-accent/[0.08] font-semibold text-panel-accent min-[769px]:hover:border-panel-accent/60 min-[769px]:hover:bg-panel-accent/[0.15] min-[769px]:hover:text-panel-accent"
					: "border-panel-border/80 bg-panel-surface text-panel-text-secondary min-[769px]:hover:border-panel-border-strong min-[769px]:hover:bg-panel-elevated min-[769px]:hover:text-panel-text";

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
					stateClasses,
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

	const qrAction = accessActions.find((action) => action.id === "qr");
	const copyActions = accessActions.filter((action) => action.id !== "qr");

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
			{detailFields.length > 0 && (
				<dl
					className={cn(
						"m-0 grid",
						isMobile
							? "grid-cols-2 gap-x-4 gap-y-2.5"
							: "grid-cols-2 gap-x-6 gap-y-3 sm:grid-cols-3 lg:grid-cols-4 xl:grid-cols-6",
					)}
				>
					{detailFields.map((field) => (
						<div
							key={field.id}
							className={cn(
								"flex min-w-0 flex-col gap-0.5",
								field.wideOnMobile && isMobile && "col-span-2",
							)}
						>
							<dt className="truncate text-start text-[11px] font-medium leading-tight text-panel-text-muted">
								{field.label}
							</dt>
							<dd className="m-0 min-w-0 text-start text-[13px] font-medium text-panel-text">
								{field.value}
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
						detailFields.length > 0 && "border-t border-panel-border/55 pt-3",
					)}
				>
					{isMobile ? (
						<div className="flex flex-col gap-2">
							{editAction || qrAction ? (
								<div className="flex items-center gap-1.5">
									{editAction
										? renderButton(editAction, {
												primary: true,
												className: "min-w-0 flex-1 justify-center",
											})
										: null}
									{qrAction
										? renderButton(qrAction, {
												className: editAction
													? "shrink-0 justify-center px-3.5"
													: "w-full justify-center",
											})
										: null}
								</div>
							) : null}

							{copyActions.length > 0 ? (
								<div className="grid grid-cols-2 gap-1.5">
									{copyActions.map((action, index) =>
										renderButton(action, {
											className:
												copyActions.length % 2 === 1 &&
												index === copyActions.length - 1
													? "col-span-2 justify-center px-2.5"
													: "justify-center px-2.5",
										}),
									)}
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
