import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { DeleteConfirmDialog } from "components/dialogs/ConfirmDialog";
import type {
	DataTableColumn,
	DataTableRowAction,
	RowActionItem,
} from "components/ui";
import { Button } from "components/ui/button";
import { toast } from "components/ui/sonner";
import { getApiErrorMessage } from "components/users/apiError";
import { resetStrategy } from "constants/UserSettings";
import { useDashboard } from "contexts/DashboardContext";
import dayjs from "dayjs";
import { cn } from "lib/cn";
import {
	Check,
	Copy,
	FastForward,
	Pencil,
	Phone,
	Send,
	StickyNote,
	Trash2,
} from "lucide-react";
import { type FC, type ReactNode, useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { fetch as apiFetch } from "service/http";
import type { User, UserListItem } from "types/User";
import { copyTextToClipboard } from "utils/clipboard";
import { formatBytes } from "utils/formatByte";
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
	onRequestDelete?: () => void;
};

const ROW_HEADER_IDS = new Set(["username", "online", "status"]);
const COPY_ACTION_IDS = new Set(["copy-subscription", "copy-configs"]);
const ACCESS_ACTION_IDS = new Set(["copy-subscription", "copy-configs", "qr"]);
const INSPECT_ACTION_IDS = new Set([
	"usage-history",
	"get-ips",
	"add-traffic",
	"extend-expire",
]);
const LIFECYCLE_ACTION_IDS = new Set(["disable", "enable", "reset", "revoke"]);
const SKIPPED_EXPANDED_COLUMN_IDS = new Set([
	"used_traffic",
	"lifetime_used_traffic",
]);

const DETAIL_ORDER = [
	"total_volume",
	"remaining_traffic",
	"used_volume",
	"speed",
	"expire",
	"periodic_reset",
	"service",
	"admin",
	"group",
	"tags",
	"last_connection",
	"online_count",
	"ip_limit",
	"speed_limit",
	"sub_updated_at",
	"sub_client",
	"created_at",
	"id",
] as const;

type DetailField = {
	id: string;
	label: ReactNode;
	value: ReactNode;
	wideOnMobile?: boolean;
};

const formatDetailTimestamp = (
	raw: string | null | undefined,
	isFa: boolean,
) => {
	if (!raw) return null;
	const parsed = dayjs(raw);
	if (!parsed.isValid()) return null;
	const formatter = new Intl.DateTimeFormat(
		isFa ? "fa-IR-u-ca-persian" : "en-US",
		{
			year: "numeric",
			month: "2-digit",
			day: "2-digit",
			hour: "2-digit",
			minute: "2-digit",
			hour12: false,
			numberingSystem: "latn",
		},
	);
	return formatter.format(parsed.toDate()).replace(",", "");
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
	onRequestDelete,
}) => {
	const { t, i18n } = useTranslation();
	const isFa = i18n.language.toLowerCase().startsWith("fa");
	const isMobile = variant === "mobile";
	const queryClient = useQueryClient();
	const refetchUsers = useDashboard((state) => state.refetchUsers);
	const [copiedActionId, setCopiedActionId] = useState<string | null>(null);

	const detailQuery = useQuery<User>({
		queryKey: ["user-detail", user.id],
		queryFn: () => apiFetch<User>(`/users/by-id/${user.id}`),
		staleTime: 30_000,
	});
	const detail = detailQuery.data;

	const activateNextMutation = useMutation({
		mutationFn: () =>
			apiFetch(`/users/by-id/${user.id}/active-next`, { method: "POST" }),
		onSuccess: () => {
			toast.success(
				t("usersTable.nextPlanActivated", { username: user.username }),
			);
			void queryClient.invalidateQueries({
				queryKey: ["user-detail", user.id],
			});
			refetchUsers(true);
		},
		onError: (error) => {
			toast.error(getApiErrorMessage(error, t("error")));
		},
	});

	const copyContact = (id: string, value: string) => {
		void copyTextToClipboard(value)
			.then(() => {
				setCopiedActionId(id);
				toast.success(t("copied"), { duration: 1500 });
			})
			.catch(() => toast.error(t("usersTable.copyFailed"), { duration: 1800 }));
	};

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
			if (
				ROW_HEADER_IDS.has(column.id) ||
				SKIPPED_EXPANDED_COLUMN_IDS.has(column.id)
			) {
				continue;
			}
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
					) : column.id === "admin" ? (
						user.admin_username ? (
							<span
								dir="ltr"
								className="inline-block max-w-full truncate font-medium text-panel-text [unicode-bidi:isolate]"
							>
								{user.admin_username}
							</span>
						) : (
							<span className="text-panel-text-muted">–</span>
						)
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
			byId.set("total_volume", {
				id: "total_volume",
				label: t("usersTable.totalVolume"),
				value: (
					<span
						dir="ltr"
						className={cn(
							"inline-block rb-tabular tabular-nums [unicode-bidi:isolate]",
							!user.data_limit
								? "text-[13px] font-semibold leading-none text-panel-text-muted"
								: "font-medium text-panel-text",
						)}
					>
						{!user.data_limit ? (
							<>
								<span aria-hidden="true">∞</span>
								<span className="sr-only">{t("unlimited")}</span>
							</>
						) : (
							formatBytes(user.data_limit)
						)}
					</span>
				),
			});
			byId.set("used_volume", {
				id: "used_volume",
				label: t("usersTable.usedVolume"),
				value: (
					<span
						dir="ltr"
						title={
							user.lifetime_used_traffic > user.used_traffic
								? `${t("usersTable.lifetimeUsage")}: ${formatBytes(user.lifetime_used_traffic)}`
								: undefined
						}
						className="inline-block font-medium rb-tabular tabular-nums text-panel-text [unicode-bidi:isolate]"
					>
						{formatBytes(user.used_traffic)}
					</span>
				),
			});
			byId.set("periodic_reset", {
				id: "periodic_reset",
				label: t("userDialog.periodicUsageReset"),
				value: <span className="truncate">{strategyLabel}</span>,
			});
		}

		if (detail?.online_count && detail.online_count > 0) {
			byId.set("online_count", {
				id: "online_count",
				label: t("usersTable.onlineDevices"),
				value: (
					<span
						dir="ltr"
						className="inline-block font-medium rb-tabular tabular-nums text-panel-text [unicode-bidi:isolate]"
					>
						{detail.online_count}
					</span>
				),
			});
		}
		if (detail?.ip_limit && detail.ip_limit > 0) {
			byId.set("ip_limit", {
				id: "ip_limit",
				label: t("usersTable.ipLimit"),
				value: (
					<span
						dir="ltr"
						className="inline-block font-medium rb-tabular tabular-nums text-panel-text [unicode-bidi:isolate]"
					>
						{detail.ip_limit}
					</span>
				),
			});
		}
		if (detail?.speed_limit_kbps && detail.speed_limit_kbps > 0) {
			byId.set("speed_limit", {
				id: "speed_limit",
				label: t("usersTable.speedLimit"),
				value: (
					<span
						dir="ltr"
						className="inline-block font-medium rb-tabular tabular-nums text-panel-text [unicode-bidi:isolate]"
					>
						{(detail.speed_limit_kbps / 1000).toFixed(1)} Mbps
					</span>
				),
			});
		}
		const subUpdatedLabel = formatDetailTimestamp(detail?.sub_updated_at, isFa);
		if (subUpdatedLabel) {
			byId.set("sub_updated_at", {
				id: "sub_updated_at",
				label: t("usersTable.subUpdatedAt"),
				value: (
					<span
						dir="ltr"
						className="inline-block truncate font-medium rb-tabular tabular-nums text-panel-text [unicode-bidi:isolate]"
					>
						{subUpdatedLabel}
					</span>
				),
			});
		}
		if (detail?.sub_last_user_agent?.trim()) {
			byId.set("sub_client", {
				id: "sub_client",
				label: t("usersTable.subClient"),
				value: (
					<span
						dir="ltr"
						title={detail.sub_last_user_agent}
						className="inline-block max-w-full truncate font-medium text-panel-text [unicode-bidi:isolate]"
					>
						{detail.sub_last_user_agent}
					</span>
				),
				wideOnMobile: true,
			});
		}
		const createdLabel = formatDetailTimestamp(
			detail?.created_at ?? user.created_at,
			isFa,
		);
		if (createdLabel) {
			byId.set("created_at", {
				id: "created_at",
				label: t("usersTable.createdAt"),
				value: (
					<span
						dir="ltr"
						className="inline-block truncate font-medium rb-tabular tabular-nums text-panel-text [unicode-bidi:isolate]"
					>
						{createdLabel}
					</span>
				),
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
	}, [columns, detail, isFa, t, user]);

	const {
		editAction,
		accessActions,
		inspectActions,
		lifecycleActions,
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

		const resolvedInspect = [
			"usage-history",
			"get-ips",
			"add-traffic",
			"extend-expire",
		].flatMap((id) => {
			const item = byId.get(id);
			return item && INSPECT_ACTION_IDS.has(item.id) ? [item] : [];
		});

		const resolvedLifecycle = ["disable", "enable", "reset", "revoke"].flatMap(
			(id) => {
				const item = byId.get(id);
				return item && LIFECYCLE_ACTION_IDS.has(item.id) ? [item] : [];
			},
		);

		let fallbackDelete = false;
		let resolvedDelete = byId.get("delete");
		if (!resolvedDelete && (onRequestDelete || onDelete)) {
			fallbackDelete = !onRequestDelete;
			resolvedDelete = {
				id: "delete",
				label: t("deleteUser.title"),
				icon: <Trash2 className="size-4" />,
				isDanger: true,
				onClick: () => {
					if (onRequestDelete) {
						onRequestDelete();
					} else {
						void onDelete?.();
					}
				},
			};
		}

		return {
			editAction: resolvedEdit,
			accessActions: resolvedAccess,
			inspectActions: resolvedInspect,
			lifecycleActions: resolvedLifecycle,
			deleteAction: resolvedDelete,
			hasFallbackDelete: fallbackDelete,
		};
	}, [onDelete, onEdit, onRequestDelete, rowActions, t, user]);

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
			? "border-panel-success/40 bg-panel-success/12 text-panel-success min-[769px]:hover:border-panel-success/60 min-[769px]:hover:bg-panel-success/18 min-[769px]:hover:text-panel-success"
			: options?.danger
				? "border-panel-danger/35 bg-panel-danger/10 text-panel-danger min-[769px]:hover:border-panel-danger/55 min-[769px]:hover:bg-panel-danger/16 min-[769px]:hover:text-panel-danger"
				: options?.primary
					? "border-panel-accent/35 bg-panel-accent/10 font-semibold text-panel-accent min-[769px]:hover:border-panel-accent/60 min-[769px]:hover:bg-panel-accent/16 min-[769px]:hover:text-panel-accent"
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
	const hasDesktopCompactFooter = Boolean(
		inspectActions.length > 0 ||
			accessActions.length > 0 ||
			editAction ||
			lifecycleActions.length > 0 ||
			deleteAction,
	);
	const hasDesktopStandardFooter = Boolean(
		inspectActions.length > 0 || lifecycleActions.length > 0,
	);

	const hasFooter = isMobile
		? Boolean(
				inspectActions.length > 0 ||
					accessActions.length > 0 ||
					editAction ||
					lifecycleActions.length > 0 ||
					deleteAction,
			)
		: compactActions
			? hasDesktopCompactFooter
			: hasDesktopStandardFooter;

	return (
		<div
			dir={dir}
			data-slot={isMobile ? "user-expanded-mobile" : "user-expanded-row"}
			className={cn(
				"relative flex flex-col overflow-hidden border-t border-panel-border/60 bg-panel-main/45",
				isMobile ? "gap-3 px-3.5 py-3" : "gap-3 px-4 py-3.5 sm:px-5",
			)}
		>
			{detailFields.length > 0 && (
				<dl
					className={cn(
						"m-0 grid",
						isMobile
							? "grid-cols-2 gap-x-4 gap-y-2.5"
							: "grid-cols-2 gap-x-5 gap-y-2.5 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-6 xl:gap-x-6",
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
							<dd className="m-0 min-w-0 text-start text-[12.5px] font-medium leading-snug text-panel-text sm:text-[13px]">
								{field.value}
							</dd>
						</div>
					))}
				</dl>
			)}

			{detail?.note?.trim() ||
			detail?.telegram_id?.trim() ||
			detail?.contact_number?.trim() ? (
				<div className="flex flex-wrap items-center gap-x-4 gap-y-2 border-t border-panel-border/50 pt-2.5 text-xs text-panel-text-secondary">
					{detail?.telegram_id?.trim() ? (
						<button
							type="button"
							onClick={(event) => {
								event.stopPropagation();
								copyContact("telegram", detail.telegram_id?.trim() ?? "");
							}}
							onKeyDown={(event) => event.stopPropagation()}
							className="inline-flex min-w-0 cursor-pointer items-center gap-1.5 rounded-[8px] border border-panel-border/70 bg-panel-surface px-2 py-1 text-panel-text transition-colors min-[769px]:hover:border-panel-border-strong min-[769px]:hover:bg-panel-elevated"
						>
							<Send
								aria-hidden="true"
								className="size-3 shrink-0 text-panel-accent"
							/>
							<span
								dir="ltr"
								className="truncate font-medium rb-tabular tabular-nums [unicode-bidi:isolate]"
							>
								{detail.telegram_id.trim()}
							</span>
							{copiedActionId === "telegram" ? (
								<Check
									aria-hidden="true"
									className="size-3 shrink-0 text-panel-success"
								/>
							) : (
								<Copy
									aria-hidden="true"
									className="size-3 shrink-0 text-panel-text-muted"
								/>
							)}
						</button>
					) : null}
					{detail?.contact_number?.trim() ? (
						<button
							type="button"
							onClick={(event) => {
								event.stopPropagation();
								copyContact("phone", detail.contact_number?.trim() ?? "");
							}}
							onKeyDown={(event) => event.stopPropagation()}
							className="inline-flex min-w-0 cursor-pointer items-center gap-1.5 rounded-[8px] border border-panel-border/70 bg-panel-surface px-2 py-1 text-panel-text transition-colors min-[769px]:hover:border-panel-border-strong min-[769px]:hover:bg-panel-elevated"
						>
							<Phone
								aria-hidden="true"
								className="size-3 shrink-0 text-panel-accent"
							/>
							<span
								dir="ltr"
								className="truncate font-medium rb-tabular tabular-nums [unicode-bidi:isolate]"
							>
								{detail.contact_number.trim()}
							</span>
							{copiedActionId === "phone" ? (
								<Check
									aria-hidden="true"
									className="size-3 shrink-0 text-panel-success"
								/>
							) : (
								<Copy
									aria-hidden="true"
									className="size-3 shrink-0 text-panel-text-muted"
								/>
							)}
						</button>
					) : null}
					{detail?.note?.trim() ? (
						<div className="flex min-w-0 max-w-full items-start gap-1.5">
							<StickyNote
								aria-hidden="true"
								className="mt-0.5 size-3.5 shrink-0 text-panel-text-muted"
							/>
							<span className="min-w-0 break-words text-[12px] leading-relaxed text-panel-text-secondary">
								{detail.note.trim()}
							</span>
						</div>
					) : null}
				</div>
			) : null}

			{(detail?.next_plans?.length ?? 0) > 0 && hasFooter ? (
				<div
					role="toolbar"
					aria-label={t("usersTable.activateNextPlan")}
					onClick={(event) => event.stopPropagation()}
					onKeyDown={(event) => event.stopPropagation()}
					className="flex items-center justify-between gap-2 rounded-[12px] border border-panel-accent/25 bg-panel-accent/[0.06] px-3 py-2 text-xs"
				>
					<span className="font-medium text-panel-text">
						{t("usersTable.hasNextPlan", {
							count: detail?.next_plans.length ?? 0,
						})}
					</span>
					<Button
						type="button"
						size="sm"
						variant="outline"
						loading={activateNextMutation.isPending}
						disabled={activateNextMutation.isPending}
						onClick={() => activateNextMutation.mutate()}
						className="h-7 shrink-0 gap-1 rounded-[9px] border-panel-accent/40 bg-panel-surface px-2.5 text-[11px] font-semibold text-panel-accent min-[769px]:hover:bg-panel-accent min-[769px]:hover:text-white max-md:min-h-9"
					>
						<FastForward aria-hidden="true" className="size-3" />
						<span>{t("usersTable.activateNextPlan")}</span>
					</Button>
				</div>
			) : null}

			{hasFooter && (
				<div
					role="toolbar"
					aria-label={t("actions")}
					onClick={(event) => event.stopPropagation()}
					onKeyDown={(event) => event.stopPropagation()}
					className={cn(
						"m-0",
						detailFields.length > 0 && "border-t border-panel-border/50 pt-3",
					)}
				>
					{isMobile ? (
						<div className="flex flex-col gap-1.5">
							{inspectActions.length > 0 ? (
								<div className="grid grid-cols-2 gap-1.5">
									{inspectActions.map((action, index) =>
										renderButton(action, {
											className:
												inspectActions.length % 2 === 1 &&
												index === inspectActions.length - 1
													? "col-span-2 justify-center px-2.5"
													: "justify-center px-2.5",
										}),
									)}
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

							{qrAction || editAction ? (
								<div className="flex items-center gap-1.5">
									{qrAction
										? renderButton(qrAction, {
												className: editAction
													? "shrink-0 justify-center px-3.5"
													: "w-full justify-center",
											})
										: null}
									{editAction
										? renderButton(editAction, {
												primary: true,
												className: "min-w-0 flex-1 justify-center",
											})
										: null}
								</div>
							) : null}

							{lifecycleActions.length > 0 || deleteAction ? (
								<div className="grid grid-cols-2 gap-1.5">
									{lifecycleActions.map((action, index) =>
										renderButton(action, {
											className:
												!deleteAction &&
												lifecycleActions.length % 2 === 1 &&
												index === lifecycleActions.length - 1
													? "col-span-2 justify-center px-2.5"
													: "justify-center px-2.5",
										}),
									)}
									{deleteAction
										? renderDeleteButton(
												lifecycleActions.length % 2 === 0
													? "col-span-2 justify-center"
													: "justify-center",
											)
										: null}
								</div>
							) : null}
						</div>
					) : (
						<div className="flex flex-wrap items-center justify-between gap-2">
							<div className="flex min-w-0 flex-wrap items-center gap-1.5">
								{inspectActions.map((action) => renderButton(action))}
								{compactActions &&
								inspectActions.length > 0 &&
								accessActions.length > 0 ? (
									<span
										aria-hidden="true"
										className="mx-0.5 hidden h-4 w-px bg-panel-border/75 sm:inline-block"
									/>
								) : null}
								{compactActions
									? accessActions.map((action) => renderButton(action))
									: null}
							</div>

							<div className="ms-auto flex min-w-0 flex-wrap items-center justify-end gap-1.5">
								{lifecycleActions.map((action) => renderButton(action))}
								{compactActions &&
								lifecycleActions.length > 0 &&
								(editAction || deleteAction) ? (
									<span
										aria-hidden="true"
										className="mx-0.5 hidden h-4 w-px bg-panel-border/75 sm:inline-block"
									/>
								) : null}
								{compactActions && editAction
									? renderButton(editAction, { primary: true })
									: null}
								{compactActions ? renderDeleteButton() : null}
							</div>
						</div>
					)}
				</div>
			)}
		</div>
	);
};
