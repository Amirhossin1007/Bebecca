import { useQuery } from "@tanstack/react-query";
import { AppleEmojiText } from "components/common/AppleEmojiText";
import { TagChips } from "components/labels/TagChips";
import { OnlineStatus } from "components/OnlineStatus";
import {
	type DataTableRowAction,
	type RowActionItem,
	RowActionsMenu,
} from "components/ui";
import { Button } from "components/ui/button";
import {
	Sheet,
	SheetContent,
	SheetDescription,
	SheetHeader,
	SheetTitle,
} from "components/ui/sheet";
import { Skeleton } from "components/ui/skeleton";
import { toast } from "components/ui/sonner";
import { UserAdminChip } from "components/users/UserAdminChip";
import { UserExpiryCountdown } from "components/users/UserExpiryCountdown";
import { UserUsageBar } from "components/users/UserUsageBar";
import { resetStrategy } from "constants/UserSettings";
import dayjs from "dayjs";
import { useBreakpointValue } from "hooks/useBreakpointValue";
import { cn } from "lib/cn";
import {
	AlertCircle,
	Check,
	ChevronDown,
	ChevronUp,
	Copy,
	Link2,
	Pencil,
	Phone,
	QrCode,
	RefreshCw,
	Send,
	StickyNote,
	X,
} from "lucide-react";
import { type FC, type ReactNode, useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { fetch as apiFetch } from "service/http";
import type { User, UserListItem } from "types/User";
import { copyTextToClipboard } from "utils/clipboard";
import { formatBytes } from "utils/formatByte";
import { toMenuItems } from "./UserRowActionButtons";
import {
	MobileUserOnlineDot,
	UserSpeed,
	UserStatusLabel,
} from "./UserTableCells";

type UserInspectorSheetProps = {
	open: boolean;
	user: UserListItem | null;
	users: UserListItem[];
	isRTL: boolean;
	canViewTraffic: boolean;
	hasPrivilegedRole: boolean;
	getRowActions: (user: UserListItem) => DataTableRowAction<UserListItem>[];
	onClose: () => void;
	onSelectUser: (user: UserListItem) => void;
};

const HEADER_ACTION_IDS = new Set(["edit", "copy-subscription", "qr"]);
const FOOTER_INSPECT_IDS = new Set(["usage-history", "get-ips"]);
const FOOTER_EXTRA_ACCESS_IDS = new Set(["copy-configs"]);
const FOOTER_LIFECYCLE_IDS = new Set(["disable", "enable", "reset", "revoke"]);
const COPY_FEEDBACK_IDS = new Set(["copy-subscription", "copy-configs"]);

const isNavigationBlockedTarget = (target: EventTarget | null) => {
	if (!(target instanceof HTMLElement)) return false;
	return Boolean(
		target.closest(
			'input, textarea, select, [contenteditable="true"], [role="menu"], [role="listbox"]',
		),
	);
};

const hasNestedDialogOpen = () =>
	Boolean(
		document.querySelector(
			'[data-slot="dialog-content"][data-state="open"], [data-slot="alert-dialog-content"][data-state="open"]',
		),
	);

const formatDetailTimestamp = (
	raw: string | null | undefined,
	isFa: boolean,
) => {
	if (!raw) return null;
	const parsed = dayjs(raw);
	if (!parsed.isValid()) return null;
	return new Intl.DateTimeFormat(isFa ? "fa-IR-u-ca-persian" : "en-US", {
		year: "numeric",
		month: "2-digit",
		day: "2-digit",
		hour: "2-digit",
		minute: "2-digit",
		hour12: false,
		numberingSystem: "latn",
	})
		.format(parsed.toDate())
		.replace(",", "");
};

type InspectorFieldRowProps = {
	label: ReactNode;
	value: ReactNode;
	wide?: boolean;
};

const InspectorFieldRow: FC<InspectorFieldRowProps> = ({
	label,
	value,
	wide = false,
}) => (
	<div className={cn("flex min-w-0 flex-col gap-0.5", wide && "col-span-2")}>
		<dt className="truncate text-start text-[11px] font-medium leading-tight text-panel-text-muted">
			{label}
		</dt>
		<dd className="m-0 min-w-0 text-start text-[13px] font-medium leading-snug text-panel-text">
			{value}
		</dd>
	</div>
);

type InspectorSectionProps = {
	title: string;
	children: ReactNode;
};

const InspectorSection: FC<InspectorSectionProps> = ({ title, children }) => (
	<section className="flex flex-col gap-2.5 border-t border-panel-border/60 pt-4 first:border-t-0 first:pt-0">
		<h3 className="text-start text-xs font-semibold text-panel-text-secondary">
			{title}
		</h3>
		{children}
	</section>
);

export const UserInspectorSheet: FC<UserInspectorSheetProps> = ({
	open,
	user,
	users,
	isRTL,
	canViewTraffic,
	hasPrivilegedRole,
	getRowActions,
	onClose,
	onSelectUser,
}) => {
	const { t, i18n } = useTranslation();
	const isFa = i18n.language.toLowerCase().startsWith("fa");
	const isDesktop = useBreakpointValue({ base: false, md: true }) ?? false;
	const [copiedId, setCopiedId] = useState<string | null>(null);

	const detailQuery = useQuery<User>({
		queryKey: ["user-detail", user?.id],
		queryFn: () => apiFetch<User>(`/users/by-id/${user?.id}`),
		enabled: Boolean(open && user?.id),
		staleTime: 30_000,
	});
	const detail = detailQuery.data;

	useEffect(() => {
		if (!copiedId) return undefined;
		const timer = window.setTimeout(() => setCopiedId(null), 1200);
		return () => window.clearTimeout(timer);
	}, [copiedId]);

	const currentIndex = user
		? users.findIndex((item) => item.username === user.username)
		: -1;
	const hasPrevious = currentIndex > 0;
	const hasNext = currentIndex >= 0 && currentIndex < users.length - 1;

	const goPrevious = () => {
		if (!hasPrevious) return;
		onSelectUser(users[currentIndex - 1]);
	};

	const goNext = () => {
		if (!hasNext) return;
		onSelectUser(users[currentIndex + 1]);
	};

	useEffect(() => {
		if (!open || !user || users.length < 2) return undefined;
		const onKeyDown = (event: KeyboardEvent) => {
			if (event.defaultPrevented) return;
			if (event.key !== "ArrowUp" && event.key !== "ArrowDown") return;
			if (isNavigationBlockedTarget(event.target) || hasNestedDialogOpen()) {
				return;
			}
			const index = users.findIndex((item) => item.username === user.username);
			if (index < 0) return;
			if (event.key === "ArrowUp" && index > 0) {
				event.preventDefault();
				onSelectUser(users[index - 1]);
			} else if (event.key === "ArrowDown" && index < users.length - 1) {
				event.preventDefault();
				onSelectUser(users[index + 1]);
			}
		};
		window.addEventListener("keydown", onKeyDown);
		return () => window.removeEventListener("keydown", onKeyDown);
	}, [onSelectUser, open, user, users]);

	const {
		editAction,
		copySubAction,
		qrAction,
		overflowActions,
		footerInspectActions,
		footerExtraAccessActions,
		footerLifecycleActions,
		deleteAction,
	} = useMemo(() => {
		if (!user) {
			return {
				editAction: undefined,
				copySubAction: undefined,
				qrAction: undefined,
				overflowActions: [] as RowActionItem[],
				footerInspectActions: [] as RowActionItem[],
				footerExtraAccessActions: [] as RowActionItem[],
				footerLifecycleActions: [] as RowActionItem[],
				deleteAction: undefined,
			};
		}
		const items = toMenuItems(getRowActions(user), user);
		const byId = new Map(items.map((item) => [item.id, item]));
		const overflow = items.filter((item) => !HEADER_ACTION_IDS.has(item.id));
		return {
			editAction: byId.get("edit"),
			copySubAction: byId.get("copy-subscription"),
			qrAction: byId.get("qr"),
			overflowActions: overflow,
			footerInspectActions: items.filter((item) =>
				FOOTER_INSPECT_IDS.has(item.id),
			),
			footerExtraAccessActions: items.filter((item) =>
				FOOTER_EXTRA_ACCESS_IDS.has(item.id),
			),
			footerLifecycleActions: items.filter((item) =>
				FOOTER_LIFECYCLE_IDS.has(item.id),
			),
			deleteAction: byId.get("delete"),
		};
	}, [getRowActions, user]);

	const copyContact = (id: string, value: string) => {
		void copyTextToClipboard(value)
			.then(() => {
				setCopiedId(id);
				toast.success(t("copied"), { duration: 1500 });
			})
			.catch(() => toast.error(t("usersTable.copyFailed"), { duration: 1800 }));
	};

	const triggerRowAction = (action: RowActionItem) => {
		if (COPY_FEEDBACK_IDS.has(action.id)) {
			setCopiedId(action.id);
		}
		action.onClick?.();
	};

	const renderFooterButton = (
		action: RowActionItem,
		options?: { danger?: boolean },
	) => {
		const isCopied = copiedId === action.id;
		const label = isCopied ? t("copied") : String(action.label);
		return (
			<Button
				key={action.id}
				type="button"
				variant="outline"
				size="sm"
				disabled={action.disabled}
				onClick={() => triggerRowAction(action)}
				className={cn(
					"h-8 min-w-0 gap-1.5 rounded-[10px] px-2.5 text-xs font-medium shadow-none transition-[background-color,border-color,color,transform] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] select-none active:scale-[0.98] max-md:min-h-11",
					isCopied
						? "border-green-600/40 bg-green-600/12 text-green-700 dark:border-panel-success/40 dark:bg-panel-success/12 dark:text-panel-success"
						: options?.danger
							? "border-red-600/35 bg-red-600/10 text-red-700 dark:border-panel-danger/35 dark:bg-panel-danger/10 dark:text-red-400 min-[769px]:hover:border-red-600/55 min-[769px]:hover:bg-red-600/16 min-[769px]:hover:text-red-700 dark:min-[769px]:hover:text-red-300"
							: "border-panel-border/80 bg-panel-surface text-panel-text-secondary min-[769px]:hover:border-panel-border-strong min-[769px]:hover:bg-panel-elevated min-[769px]:hover:text-panel-text",
				)}
			>
				<span
					aria-hidden="true"
					className="inline-flex size-3.5 shrink-0 items-center justify-center [&>svg]:size-3.5"
				>
					{isCopied ? <Check /> : action.icon}
				</span>
				<span className="truncate">{label}</span>
			</Button>
		);
	};

	const isDetailLoading = detailQuery.isPending && !detail;
	const detailError = detailQuery.isError ? t("usersTable.loadError") : null;

	const strategyMatched = user
		? resetStrategy.find(
				(item) => item.value === (user.data_limit_reset_strategy ?? "no_reset"),
			)
		: undefined;
	const strategyLabel = strategyMatched
		? t(`userDialog.resetStrategy${strategyMatched.title}`)
		: t("userDialog.resetStrategyNo");

	const subUpdatedLabel = formatDetailTimestamp(detail?.sub_updated_at, isFa);
	const createdLabel = formatDetailTimestamp(
		detail?.created_at ?? user?.created_at,
		isFa,
	);
	const onHoldTimeoutLabel = formatDetailTimestamp(
		detail?.on_hold_timeout,
		isFa,
	);
	const hasSpeedLimit = Boolean(
		detail?.speed_limit_kbps && detail.speed_limit_kbps > 0,
	);
	const hasIpLimit = Boolean(detail?.ip_limit && detail.ip_limit > 0);
	const hasOnlineCount = Boolean(
		detail?.online_count && detail.online_count > 0,
	);
	const hasContactSection = Boolean(
		detail?.telegram_id?.trim() ||
			detail?.contact_number?.trim() ||
			detail?.note?.trim(),
	);

	return (
		<Sheet
			open={open && Boolean(user)}
			onOpenChange={(next) => {
				if (!next) onClose();
			}}
		>
			<SheetContent
				side={isDesktop ? (isRTL ? "left" : "right") : "bottom"}
				dir={isRTL ? "rtl" : "ltr"}
				showCloseButton={false}
				onOpenAutoFocus={(event) => event.preventDefault()}
				className={cn(
					"flex flex-col gap-0 overflow-hidden border-panel-border bg-panel-surface p-0 text-panel-text",
					isDesktop
						? "h-full w-full rounded-s-[20px] sm:w-[440px] sm:max-w-[460px]"
						: "max-h-[88dvh] w-full rounded-t-[20px] pb-[env(safe-area-inset-bottom,0px)]",
				)}
			>
				{user ? (
					<>
						<SheetHeader className="shrink-0 gap-2.5 border-b border-panel-border/70 px-4 py-3.5 text-start sm:px-5">
							<div className="flex items-start justify-between gap-2">
								<div className="flex min-w-0 flex-1 flex-col gap-1">
									<div className="flex min-w-0 items-center gap-2">
										<MobileUserOnlineDot user={user} />
										<SheetTitle className="min-w-0 flex-1 text-start text-[15px] font-bold text-panel-text">
											<span
												dir="ltr"
												title={user.username}
												className="block max-w-full truncate text-start [unicode-bidi:isolate]"
											>
												{user.username}
											</span>
										</SheetTitle>
									</div>
									<div className="flex flex-wrap items-center gap-2">
										<UserStatusLabel status={user.status} className="text-xs" />
										<span
											dir="ltr"
											className="text-xs font-medium text-panel-text-muted rb-tabular tabular-nums [unicode-bidi:isolate]"
										>
											#{user.id}
										</span>
									</div>
								</div>
								<SheetDescription className="sr-only">
									{t("usersTable.inspectorTitle")}
								</SheetDescription>

								<div className="flex shrink-0 items-center gap-1">
									{users.length > 1 ? (
										<>
											<Button
												type="button"
												variant="ghost"
												size="icon-sm"
												disabled={!hasPrevious}
												onClick={goPrevious}
												aria-label={t("usersTable.inspectorPrevious")}
												title={t("usersTable.inspectorPrevious")}
												className="rounded-[10px] text-panel-text-secondary min-[769px]:hover:bg-panel-elevated min-[769px]:hover:text-panel-text max-md:size-11"
											>
												<ChevronUp aria-hidden="true" className="size-4" />
											</Button>
											<Button
												type="button"
												variant="ghost"
												size="icon-sm"
												disabled={!hasNext}
												onClick={goNext}
												aria-label={t("usersTable.inspectorNext")}
												title={t("usersTable.inspectorNext")}
												className="rounded-[10px] text-panel-text-secondary min-[769px]:hover:bg-panel-elevated min-[769px]:hover:text-panel-text max-md:size-11"
											>
												<ChevronDown aria-hidden="true" className="size-4" />
											</Button>
										</>
									) : null}
									<Button
										type="button"
										variant="ghost"
										size="icon-sm"
										onClick={onClose}
										aria-label={t("close")}
										title={t("close")}
										className="rounded-[10px] text-panel-text-muted min-[769px]:hover:bg-panel-elevated min-[769px]:hover:text-panel-text max-md:size-11"
									>
										<X aria-hidden="true" className="size-4" />
									</Button>
								</div>
							</div>

							<div className="flex flex-wrap items-center gap-1.5">
								{editAction ? (
									<Button
										type="button"
										size="sm"
										onClick={() => triggerRowAction(editAction)}
										className="h-8 gap-1.5 rounded-[10px] bg-panel-accent px-3 text-xs font-semibold text-white shadow-2xs min-[769px]:hover:bg-panel-accent-hover min-[769px]:hover:text-white max-md:min-h-11"
									>
										<Pencil aria-hidden="true" className="size-3.5" />
										<span>{editAction.label}</span>
									</Button>
								) : null}
								{copySubAction ? (
									<Button
										type="button"
										variant="outline"
										size="sm"
										disabled={copySubAction.disabled}
										onClick={() => triggerRowAction(copySubAction)}
										className={cn(
											"h-8 gap-1.5 rounded-[10px] px-2.5 text-xs font-medium shadow-none max-md:min-h-11",
											copiedId === copySubAction.id
												? "border-green-600/40 bg-green-600/12 text-green-700 dark:border-panel-success/40 dark:bg-panel-success/12 dark:text-panel-success"
												: "border-panel-border/80 bg-panel-surface text-panel-text-secondary min-[769px]:hover:border-panel-border-strong min-[769px]:hover:bg-panel-elevated min-[769px]:hover:text-panel-text",
										)}
									>
										{copiedId === copySubAction.id ? (
											<Check aria-hidden="true" className="size-3.5" />
										) : (
											<Link2 aria-hidden="true" className="size-3.5" />
										)}
										<span>
											{copiedId === copySubAction.id
												? t("copied")
												: copySubAction.label}
										</span>
									</Button>
								) : null}
								{qrAction ? (
									<Button
										type="button"
										variant="outline"
										size="sm"
										onClick={() => triggerRowAction(qrAction)}
										aria-label={String(qrAction.label)}
										title={String(qrAction.label)}
										className="h-8 gap-1.5 rounded-[10px] border-panel-border/80 bg-panel-surface px-2.5 text-xs font-medium text-panel-text-secondary shadow-none min-[769px]:hover:border-panel-border-strong min-[769px]:hover:bg-panel-elevated min-[769px]:hover:text-panel-text max-md:min-h-11"
									>
										<QrCode aria-hidden="true" className="size-3.5" />
										<span>{qrAction.label}</span>
									</Button>
								) : null}
								{overflowActions.length > 0 ? (
									<RowActionsMenu
										nativeTooltip
										actions={overflowActions}
										hasActions
										label={t("actions")}
									/>
								) : null}
							</div>
						</SheetHeader>

						<div className="min-h-0 flex-1 space-y-4 overflow-y-auto overscroll-contain px-4 py-4 sm:px-5">
							{detailError ? (
								<div
									role="alert"
									className="flex flex-wrap items-center justify-between gap-2 rounded-[14px] border border-red-600/35 bg-red-600/[0.08] px-3 py-2 text-start dark:border-panel-danger/35 dark:bg-panel-danger/[0.08]"
								>
									<span className="flex min-w-0 items-center gap-2 text-xs font-medium text-panel-text">
										<AlertCircle
											aria-hidden="true"
											className="size-4 shrink-0 text-red-700 dark:text-red-400"
										/>
										<span className="truncate">{detailError}</span>
									</span>
									<Button
										type="button"
										variant="outline"
										size="xs"
										onClick={() => void detailQuery.refetch()}
										className="h-7 shrink-0 gap-1 rounded-[9px] border-red-600/35 bg-panel-surface px-2.5 text-xs font-semibold text-red-700 dark:border-panel-danger/35 dark:text-red-400 min-[769px]:hover:bg-red-600/10 max-md:min-h-11"
									>
										<RefreshCw aria-hidden="true" className="size-3" />
										<span>{t("usersTable.retry")}</span>
									</Button>
								</div>
							) : null}

							<InspectorSection title={t("usersTable.sectionUsageLimits")}>
								{canViewTraffic ? (
									<UserUsageBar
										variant="compact"
										used={user.used_traffic}
										total={user.data_limit}
										unlimitedLabel={t("unlimited")}
									/>
								) : null}
								<dl className="m-0 grid grid-cols-2 gap-x-4 gap-y-3">
									{canViewTraffic ? (
										<>
											<InspectorFieldRow
												label={t("usersTable.usedVolume")}
												value={
													<span
														dir="ltr"
														className="inline-block rb-tabular tabular-nums [unicode-bidi:isolate]"
													>
														{formatBytes(user.used_traffic)}
													</span>
												}
											/>
											<InspectorFieldRow
												label={t("usersTable.remainingTraffic")}
												value={
													<span
														dir="ltr"
														className="inline-block rb-tabular tabular-nums [unicode-bidi:isolate]"
													>
														{!user.data_limit ? (
															<>
																<span aria-hidden="true">∞</span>
																<span className="sr-only">
																	{t("unlimited")}
																</span>
															</>
														) : (
															formatBytes(
																Math.max(
																	user.data_limit - user.used_traffic,
																	0,
																),
															)
														)}
													</span>
												}
											/>
											<InspectorFieldRow
												label={t("usersTable.totalVolume")}
												value={
													<span
														dir="ltr"
														className="inline-block rb-tabular tabular-nums [unicode-bidi:isolate]"
													>
														{!user.data_limit ? (
															<>
																<span aria-hidden="true">∞</span>
																<span className="sr-only">
																	{t("unlimited")}
																</span>
															</>
														) : (
															formatBytes(user.data_limit)
														)}
													</span>
												}
											/>
											<InspectorFieldRow
												label={t("usersTable.lifetimeUsage")}
												value={
													<span
														dir="ltr"
														className="inline-block rb-tabular tabular-nums [unicode-bidi:isolate]"
													>
														{formatBytes(user.lifetime_used_traffic)}
													</span>
												}
											/>
											<InspectorFieldRow
												label={t("userDialog.periodicUsageReset")}
												value={
													<span className="truncate">{strategyLabel}</span>
												}
											/>
											{(user.upload_speed ?? 0) > 0 ||
											(user.download_speed ?? 0) > 0 ? (
												<InspectorFieldRow
													label={t("usersTable.speed")}
													value={<UserSpeed user={user} />}
												/>
											) : null}
										</>
									) : null}
									{isDetailLoading ? (
										<InspectorFieldRow
											label={t("usersTable.ipLimit")}
											value={<Skeleton className="h-4 w-16 rounded-md" />}
										/>
									) : hasIpLimit ? (
										<InspectorFieldRow
											label={t("usersTable.ipLimit")}
											value={
												<span
													dir="ltr"
													className="inline-block rb-tabular tabular-nums [unicode-bidi:isolate]"
												>
													{detail?.ip_limit}
												</span>
											}
										/>
									) : null}
									{isDetailLoading ? (
										<InspectorFieldRow
											label={t("usersTable.speedLimit")}
											value={<Skeleton className="h-4 w-20 rounded-md" />}
										/>
									) : hasSpeedLimit ? (
										<InspectorFieldRow
											label={t("usersTable.speedLimit")}
											value={
												<span
													dir="ltr"
													className="inline-block rb-tabular tabular-nums [unicode-bidi:isolate]"
												>
													{(detail?.speed_limit_kbps ?? 0) < 1000
														? `${detail?.speed_limit_kbps} kbps`
														: `${Number(((detail?.speed_limit_kbps ?? 0) / 1000).toFixed(2))} Mbps`}
												</span>
											}
										/>
									) : null}
								</dl>
							</InspectorSection>

							<InspectorSection title={t("usersTable.sectionConnectionSub")}>
								<dl className="m-0 grid grid-cols-2 gap-x-4 gap-y-3">
									{isDetailLoading ? (
										<InspectorFieldRow
											label={t("usersTable.onlineDevices")}
											value={<Skeleton className="h-4 w-12 rounded-md" />}
										/>
									) : hasOnlineCount ? (
										<InspectorFieldRow
											label={t("usersTable.onlineDevices")}
											value={
												<span
													dir="ltr"
													className="inline-block rb-tabular tabular-nums [unicode-bidi:isolate]"
												>
													{detail?.online_count}
												</span>
											}
										/>
									) : null}
									<InspectorFieldRow
										label={t("bulkActions.delete.lastOnline")}
										value={
											<OnlineStatus
												lastOnline={user.online_at ?? null}
												isOnline={user.is_online}
												withMargin={false}
												compact
											/>
										}
									/>
									{isDetailLoading ? (
										<InspectorFieldRow
											label={t("usersTable.subUpdatedAt")}
											value={<Skeleton className="h-4 w-28 rounded-md" />}
										/>
									) : subUpdatedLabel ? (
										<InspectorFieldRow
											label={t("usersTable.subUpdatedAt")}
											value={
												<span
													dir="ltr"
													className="inline-block truncate rb-tabular tabular-nums [unicode-bidi:isolate]"
												>
													{subUpdatedLabel}
												</span>
											}
										/>
									) : null}
									{isDetailLoading ? (
										<InspectorFieldRow
											label={t("usersTable.subClient")}
											value={<Skeleton className="h-4 w-32 rounded-md" />}
											wide
										/>
									) : detail?.sub_last_user_agent?.trim() ? (
										<InspectorFieldRow
											label={t("usersTable.subClient")}
											wide
											value={
												<span
													dir="ltr"
													title={detail.sub_last_user_agent}
													className="inline-block max-w-full truncate [unicode-bidi:isolate]"
												>
													{detail.sub_last_user_agent}
												</span>
											}
										/>
									) : null}
									{createdLabel ? (
										<InspectorFieldRow
											label={t("usersTable.createdAt")}
											value={
												<span
													dir="ltr"
													className="inline-block truncate rb-tabular tabular-nums [unicode-bidi:isolate]"
												>
													{createdLabel}
												</span>
											}
										/>
									) : null}
									<InspectorFieldRow
										label={t("usersTable.expire")}
										value={
											<UserExpiryCountdown
												expire={user.expire}
												status={user.status}
											/>
										}
									/>
									{onHoldTimeoutLabel ? (
										<InspectorFieldRow
											label={t("usersTable.onHoldTimeout")}
											value={
												<span
													dir="ltr"
													className="inline-block truncate rb-tabular tabular-nums [unicode-bidi:isolate]"
												>
													{onHoldTimeoutLabel}
												</span>
											}
										/>
									) : null}
								</dl>
							</InspectorSection>

							<InspectorSection title={t("usersTable.sectionOrganization")}>
								<dl className="m-0 grid grid-cols-2 gap-x-4 gap-y-3">
									<InspectorFieldRow
										label={t("usersTable.service")}
										value={
											user.service_name ? (
												<span className="inline-block max-w-full truncate">
													<AppleEmojiText>{user.service_name}</AppleEmojiText>
												</span>
											) : (
												<span className="text-panel-text-muted">
													{t("usersTable.defaultService")}
												</span>
											)
										}
									/>
									{hasPrivilegedRole ? (
										<InspectorFieldRow
											label={t("usersTable.admin")}
											value={
												user.admin_username ? (
													<UserAdminChip adminUsername={user.admin_username} />
												) : (
													<span className="text-panel-text-muted">–</span>
												)
											}
										/>
									) : null}
									<InspectorFieldRow
										label={t("groups.group")}
										value={
											user.group ? (
												<span
													dir="auto"
													className="inline-block max-w-full truncate [unicode-bidi:isolate]"
												>
													<AppleEmojiText>{user.group.name}</AppleEmojiText>
												</span>
											) : (
												<span className="text-panel-text-muted">–</span>
											)
										}
									/>
									{detail?.auto_delete_in_days &&
									detail.auto_delete_in_days > 0 ? (
										<InspectorFieldRow
											label={t("usersTable.autoDeleteDays")}
											value={t("usersTable.autoDeleteValue", {
												count: detail.auto_delete_in_days,
											})}
										/>
									) : null}
									{user.tags && user.tags.length > 0 ? (
										<InspectorFieldRow
											label={t("tags.title")}
											wide
											value={<TagChips tags={user.tags} limit={12} />}
										/>
									) : null}
								</dl>
							</InspectorSection>

							{hasContactSection ? (
								<InspectorSection title={t("usersTable.sectionContactNote")}>
									<div className="flex flex-col gap-2.5">
										{detail?.telegram_id?.trim() ||
										detail?.contact_number?.trim() ? (
											<div className="flex flex-wrap items-center gap-2">
												{detail?.telegram_id?.trim() ? (
													<button
														type="button"
														onClick={() =>
															copyContact(
																"telegram",
																detail.telegram_id?.trim() ?? "",
															)
														}
														className="inline-flex h-9 min-w-0 cursor-pointer touch-manipulation items-center gap-1.5 rounded-[10px] border border-panel-border/75 bg-panel-elevated/35 px-3 text-xs font-medium text-panel-text transition-colors min-[769px]:hover:border-panel-border-strong min-[769px]:hover:bg-panel-elevated max-md:min-h-11"
													>
														<Send
															aria-hidden="true"
															className="size-3.5 shrink-0 text-panel-accent"
														/>
														<span
															dir="ltr"
															className="truncate rb-tabular tabular-nums [unicode-bidi:isolate]"
														>
															{detail.telegram_id.trim()}
														</span>
														{copiedId === "telegram" ? (
															<Check
																aria-hidden="true"
																className="size-3.5 shrink-0 text-green-700 dark:text-panel-success"
															/>
														) : (
															<Copy
																aria-hidden="true"
																className="size-3.5 shrink-0 text-panel-text-muted"
															/>
														)}
													</button>
												) : null}
												{detail?.contact_number?.trim() ? (
													<button
														type="button"
														onClick={() =>
															copyContact(
																"phone",
																detail.contact_number?.trim() ?? "",
															)
														}
														className="inline-flex h-9 min-w-0 cursor-pointer touch-manipulation items-center gap-1.5 rounded-[10px] border border-panel-border/75 bg-panel-elevated/35 px-3 text-xs font-medium text-panel-text transition-colors min-[769px]:hover:border-panel-border-strong min-[769px]:hover:bg-panel-elevated max-md:min-h-11"
													>
														<Phone
															aria-hidden="true"
															className="size-3.5 shrink-0 text-panel-accent"
														/>
														<span
															dir="ltr"
															className="truncate rb-tabular tabular-nums [unicode-bidi:isolate]"
														>
															{detail.contact_number.trim()}
														</span>
														{copiedId === "phone" ? (
															<Check
																aria-hidden="true"
																className="size-3.5 shrink-0 text-green-700 dark:text-panel-success"
															/>
														) : (
															<Copy
																aria-hidden="true"
																className="size-3.5 shrink-0 text-panel-text-muted"
															/>
														)}
													</button>
												) : null}
											</div>
										) : null}
										{detail?.note?.trim() ? (
											<div className="flex items-start gap-2 rounded-[12px] border border-panel-border/60 bg-panel-elevated/30 px-3 py-2.5 text-xs leading-relaxed text-panel-text-secondary">
												<StickyNote
													aria-hidden="true"
													className="mt-0.5 size-3.5 shrink-0 text-panel-text-muted"
												/>
												<p className="min-w-0 break-words whitespace-pre-wrap">
													{detail.note.trim()}
												</p>
											</div>
										) : null}
									</div>
								</InspectorSection>
							) : null}
						</div>

						{footerInspectActions.length > 0 ||
						footerExtraAccessActions.length > 0 ||
						footerLifecycleActions.length > 0 ||
						deleteAction ? (
							<div
								role="toolbar"
								aria-label={t("actions")}
								className="flex shrink-0 flex-wrap items-center gap-1.5 border-t border-panel-border/70 bg-panel-surface px-4 py-3 sm:px-5"
							>
								{footerInspectActions.map((action) =>
									renderFooterButton(action),
								)}
								{footerExtraAccessActions.map((action) =>
									renderFooterButton(action),
								)}
								{footerLifecycleActions.map((action) =>
									renderFooterButton(action),
								)}
								{deleteAction
									? renderFooterButton(deleteAction, { danger: true })
									: null}
							</div>
						) : null}
					</>
				) : null}
			</SheetContent>
		</Sheet>
	);
};
