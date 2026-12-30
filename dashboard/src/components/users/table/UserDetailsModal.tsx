import { useQuery } from "@tanstack/react-query";
import { AppleEmojiText } from "components/common/AppleEmojiText";
import { TagChips } from "components/labels/TagChips";
import { OnlineStatus } from "components/OnlineStatus";
import type { DataTableRowAction, RowActionItem } from "components/ui";
import { Button } from "components/ui/button";
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogTitle,
} from "components/ui/dialog";
import { Skeleton } from "components/ui/skeleton";
import { toast } from "components/ui/sonner";
import { UserAdminChip } from "components/users/UserAdminChip";
import { UserExpiryCountdown } from "components/users/UserExpiryCountdown";
import { UserUsageBar } from "components/users/UserUsageBar";
import { resetStrategy } from "constants/UserSettings";
import { useDashboard } from "contexts/DashboardContext";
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
import {
	LocalizedBytesText,
	LocalizedIdText,
} from "components/users/LocalizedNumber";
import {
	formatLocalizedDateTime,
	formatLocalizedDaysCount,
	formatLocalizedDuration,
	formatLocalizedNumber,
	formatLocalizedSpeedLimit,
	isPersianLanguage,
} from "utils/userFormatting";
import { toMenuItems } from "./UserRowActionButtons";
import {
	MobileUserOnlineDot,
	UserSpeed,
	UserStatusLabel,
} from "./UserTableCells";

type UserDetailsModalProps = {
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

const FOOTER_INSPECT_IDS = new Set(["usage-history", "get-ips"]);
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

const hasNestedModalOpen = () => {
	const dialogs = document.querySelectorAll(
		'[data-slot="dialog-content"][data-state="open"], [data-slot="alert-dialog-content"][data-state="open"]',
	);
	return dialogs.length > 1;
};

type DetailFieldProps = {
	label: ReactNode;
	value: ReactNode;
	wide?: boolean;
};

const DetailField: FC<DetailFieldProps> = ({ label, value, wide = false }) => (
	<div
		className={cn(
			"flex min-w-0 flex-col gap-0.5 rounded-[12px] border border-panel-border/55 bg-panel-elevated/25 px-3 py-2",
			wide && "sm:col-span-2",
		)}
	>
		<dt className="truncate text-start text-[11px] font-medium leading-tight text-panel-text-muted">
			{label}
		</dt>
		<dd className="m-0 min-w-0 text-start text-[13px] font-medium leading-snug text-panel-text">
			{value}
		</dd>
	</div>
);

type DetailSectionProps = {
	title: string;
	children: ReactNode;
};

const DetailSection: FC<DetailSectionProps> = ({ title, children }) => (
	<section className="flex flex-col gap-2.5 border-t border-panel-border/60 pt-4 first:border-t-0 first:pt-0">
		<h3 className="text-start text-xs font-semibold text-panel-text-secondary">
			{title}
		</h3>
		{children}
	</section>
);

export const UserDetailsModal: FC<UserDetailsModalProps> = ({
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
	const lang = i18n.resolvedLanguage || i18n.language || "en";
	const isFa = isPersianLanguage(lang);
	const numDir = isFa ? "rtl" : "ltr";
	const numericClass = isFa
		? "[font-variant-numeric:normal] [font-feature-settings:normal]"
		: "rb-tabular tabular-nums";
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

	useEffect(() => {
		if (!open || !user || users.length < 2) return undefined;
		const onKeyDown = (event: KeyboardEvent) => {
			if (event.defaultPrevented) return;
			if (event.key !== "ArrowUp" && event.key !== "ArrowDown") return;
			if (isNavigationBlockedTarget(event.target) || hasNestedModalOpen()) {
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
		copyConfigsAction,
		qrAction,
		footerInspectActions,
		footerLifecycleActions,
		deleteAction,
	} = useMemo(() => {
		if (!user) {
			return {
				editAction: undefined,
				copySubAction: undefined,
				copyConfigsAction: undefined,
				qrAction: undefined,
				footerInspectActions: [] as RowActionItem[],
				footerLifecycleActions: [] as RowActionItem[],
				deleteAction: undefined,
			};
		}
		const items = toMenuItems(getRowActions(user), user);
		const byId = new Map(items.map((item) => [item.id, item]));
		return {
			editAction: byId.get("edit"),
			copySubAction: byId.get("copy-subscription"),
			copyConfigsAction: byId.get("copy-configs"),
			qrAction: byId.get("qr"),
			footerInspectActions: items.filter((item) =>
				FOOTER_INSPECT_IDS.has(item.id),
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
	const liveUserStat = useDashboard((state) =>
		user ? state.liveUserStats[user.id] : undefined,
	);
	const effectiveIsOnline = liveUserStat?.is_online ?? user?.is_online ?? false;
	const effectiveUpload = liveUserStat?.upload_speed ?? user?.upload_speed ?? 0;
	const effectiveDownload =
		liveUserStat?.download_speed ?? user?.download_speed ?? 0;

	const strategyMatched = user
		? resetStrategy.find(
				(item) => item.value === (user.data_limit_reset_strategy ?? "no_reset"),
			)
		: undefined;
	const strategyLabel = strategyMatched
		? t(`userDialog.resetStrategy${strategyMatched.title}`)
		: t("userDialog.resetStrategyNo");

	const subUpdatedLabel = formatLocalizedDateTime(detail?.sub_updated_at, lang);
	const createdLabel = formatLocalizedDateTime(
		detail?.created_at ?? user?.created_at,
		lang,
	);
	const onHoldTimeoutLabel = formatLocalizedDateTime(
		detail?.on_hold_timeout,
		lang,
	);
	const expireDateLabel =
		user?.expire && user.expire > 0 && user.status !== "on_hold"
			? formatLocalizedDateTime(user.expire, lang, { isUnixSeconds: true })
			: null;
	const onHoldDurationLabel =
		detail?.on_hold_expire_duration && detail.on_hold_expire_duration > 0
			? formatLocalizedDuration(detail.on_hold_expire_duration, lang, 2)
			: null;
	const hasSpeedLimit = Boolean(
		detail?.speed_limit_kbps && detail.speed_limit_kbps > 0,
	);
	const hasIpLimit = Boolean(detail?.ip_limit && detail.ip_limit > 0);
	const hasOnlineCount = Boolean(
		detail?.online_count && detail.online_count > 0,
	);
	const hasLiveSpeed = Boolean(
		user && (effectiveUpload > 0 || effectiveDownload > 0),
	);
	const nextPlans = detail?.next_plans ?? [];
	const firstNextPlan = nextPlans[0];
	const hasContactSection = Boolean(
		detail?.telegram_id?.trim() ||
			detail?.contact_number?.trim() ||
			detail?.note?.trim(),
	);

	return (
		<Dialog
			open={open && Boolean(user)}
			onOpenChange={(next) => {
				if (!next) onClose();
			}}
		>
			<DialogContent
				dir={isRTL ? "rtl" : "ltr"}
				showCloseButton={false}
				onOpenAutoFocus={(event) => event.preventDefault()}
				className="flex max-h-[90dvh] w-[calc(100%-1.5rem)] max-w-[680px] flex-col gap-0 overflow-hidden rounded-[20px] border border-panel-border bg-panel-surface p-0 text-panel-text sm:max-w-[680px]"
			>
				{user ? (
					<>
						<header className="flex shrink-0 flex-col gap-3 border-b border-panel-border/70 px-4 py-3.5 sm:px-5 sm:py-4">
							<div className="flex items-start justify-between gap-2">
								<div className="flex min-w-0 flex-1 flex-col gap-1.5">
									<div className="flex min-w-0 items-center gap-2">
										<MobileUserOnlineDot user={user} />
										<DialogTitle className="min-w-0 flex-1 text-start text-base font-bold leading-snug text-panel-text">
											<span
												dir="ltr"
												title={user.username}
												className="block max-w-full truncate text-start [unicode-bidi:isolate]"
											>
												{user.username}
											</span>
										</DialogTitle>
									</div>
									<div className="flex flex-wrap items-center gap-2">
										<UserStatusLabel status={user.status} pill />
										<LocalizedIdText
											id={user.id}
											lang={lang}
											className="text-xs font-medium text-panel-text-muted"
										/>
									</div>
								</div>
								<DialogDescription className="sr-only">
									{t("usersTable.inspectorTitle")}
								</DialogDescription>

								<div className="flex shrink-0 items-center gap-1">
									{users.length > 1 ? (
										<>
											<Button
												type="button"
												variant="ghost"
												size="icon-sm"
												disabled={!hasPrevious}
												onClick={() =>
													hasPrevious && onSelectUser(users[currentIndex - 1])
												}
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
												onClick={() =>
													hasNext && onSelectUser(users[currentIndex + 1])
												}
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
								{copyConfigsAction ? (
									<Button
										type="button"
										variant="outline"
										size="sm"
										disabled={copyConfigsAction.disabled}
										onClick={() => triggerRowAction(copyConfigsAction)}
										className={cn(
											"h-8 gap-1.5 rounded-[10px] px-2.5 text-xs font-medium shadow-none max-md:min-h-11",
											copiedId === copyConfigsAction.id
												? "border-green-600/40 bg-green-600/12 text-green-700 dark:border-panel-success/40 dark:bg-panel-success/12 dark:text-panel-success"
												: "border-panel-border/80 bg-panel-surface text-panel-text-secondary min-[769px]:hover:border-panel-border-strong min-[769px]:hover:bg-panel-elevated min-[769px]:hover:text-panel-text",
										)}
									>
										{copiedId === copyConfigsAction.id ? (
											<Check aria-hidden="true" className="size-3.5" />
										) : (
											<Copy aria-hidden="true" className="size-3.5" />
										)}
										<span>
											{copiedId === copyConfigsAction.id
												? t("copied")
												: copyConfigsAction.label}
										</span>
									</Button>
								) : null}
								{qrAction ? (
									<Button
										type="button"
										variant="outline"
										size="sm"
										onClick={() => triggerRowAction(qrAction)}
										className="h-8 gap-1.5 rounded-[10px] border-panel-border/80 bg-panel-surface px-2.5 text-xs font-medium text-panel-text-secondary shadow-none min-[769px]:hover:border-panel-border-strong min-[769px]:hover:bg-panel-elevated min-[769px]:hover:text-panel-text max-md:min-h-11"
									>
										<QrCode aria-hidden="true" className="size-3.5" />
										<span>{qrAction.label}</span>
									</Button>
								) : null}
							</div>
						</header>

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

							<DetailSection title={t("usersTable.sectionUsageLimits")}>
								{canViewTraffic ? (
									<UserUsageBar
										variant="compact"
										used={user.used_traffic}
										total={user.data_limit}
										unlimitedLabel={t("unlimited")}
									/>
								) : null}
								<dl className="m-0 grid grid-cols-1 gap-2 sm:grid-cols-2">
									{canViewTraffic ? (
										<>
											<DetailField
												label={t("usersTable.usedVolume")}
												value={
													<LocalizedBytesText
														bytes={user.used_traffic}
														decimals={2}
														lang={lang}
													/>
												}
											/>
											<DetailField
												label={t("usersTable.remainingTraffic")}
												value={
													!user.data_limit ? (
														t("unlimited")
													) : (
														<LocalizedBytesText
															bytes={Math.max(
																user.data_limit - user.used_traffic,
																0,
															)}
															decimals={2}
															lang={lang}
														/>
													)
												}
											/>
											<DetailField
												label={t("usersTable.totalVolume")}
												value={
													!user.data_limit ? (
														t("unlimited")
													) : (
														<LocalizedBytesText
															bytes={user.data_limit}
															decimals={2}
															lang={lang}
														/>
													)
												}
											/>
											<DetailField
												label={t("usersTable.lifetimeUsage")}
												value={
													<LocalizedBytesText
														bytes={user.lifetime_used_traffic}
														decimals={2}
														lang={lang}
													/>
												}
											/>
											<DetailField
												label={t("userDialog.periodicUsageReset")}
												value={
													<span className="truncate">{strategyLabel}</span>
												}
											/>
											{hasLiveSpeed ? (
												<DetailField
													label={t("usersTable.speed")}
													value={<UserSpeed user={user} inline />}
												/>
											) : null}
										</>
									) : null}
									{isDetailLoading ? (
										<>
											<DetailField
												label={t("usersTable.ipLimit")}
												value={<Skeleton className="h-4 w-16 rounded-md" />}
											/>
											<DetailField
												label={t("usersTable.speedLimit")}
												value={<Skeleton className="h-4 w-20 rounded-md" />}
											/>
										</>
									) : (
										<>
											{hasIpLimit ? (
												<DetailField
													label={t("usersTable.ipLimit")}
													value={
														<span
															dir={numDir}
															className={cn(
																"inline-block [unicode-bidi:isolate]",
																numericClass,
															)}
														>
															{formatLocalizedNumber(
																detail?.ip_limit ?? 0,
																lang,
																{ useGrouping: false },
															)}
														</span>
													}
												/>
											) : null}
											{hasSpeedLimit ? (
												<DetailField
													label={t("usersTable.speedLimit")}
													value={
														<span
															dir="ltr"
															className="inline-block rb-tabular tabular-nums [unicode-bidi:isolate]"
														>
															{formatLocalizedSpeedLimit(
																detail?.speed_limit_kbps ?? 0,
																lang,
															)}
														</span>
													}
												/>
											) : null}
										</>
									)}
								</dl>
							</DetailSection>

							<DetailSection title={t("usersTable.sectionConnectionSub")}>
								<dl className="m-0 grid grid-cols-1 gap-2 sm:grid-cols-2">
									<DetailField
										label={t("usersTable.online")}
										value={
											<span
												className={cn(
													"inline-flex items-center gap-1.5 text-[13px] font-semibold",
													effectiveIsOnline
														? "text-green-700 dark:text-panel-success"
														: "text-panel-text-secondary",
												)}
											>
												<span
													aria-hidden="true"
													className={cn(
														"size-1.5 rounded-full",
														effectiveIsOnline
															? "bg-green-600 dark:bg-panel-success"
															: "bg-panel-text-muted",
													)}
												/>
												{t(
													effectiveIsOnline
														? "usersTable.online"
														: "usersTable.offline",
												)}
											</span>
										}
									/>
									{isDetailLoading ? (
										<DetailField
											label={t("usersTable.onlineDevices")}
											value={<Skeleton className="h-4 w-12 rounded-md" />}
										/>
									) : hasOnlineCount ? (
										<DetailField
											label={t("usersTable.onlineDevices")}
											value={
												<span
													dir={numDir}
													className={cn(
														"inline-block [unicode-bidi:isolate]",
														numericClass,
													)}
												>
													{formatLocalizedNumber(
														detail?.online_count ?? 0,
														lang,
														{ useGrouping: false },
													)}
												</span>
											}
										/>
									) : null}
									<DetailField
										label={t("bulkActions.delete.lastOnline")}
										value={
											<OnlineStatus
												lastOnline={user.online_at ?? null}
												isOnline={effectiveIsOnline}
												withMargin={false}
												compact
											/>
										}
									/>
									<DetailField
										label={t("usersTable.expire")}
										value={
											<div className="flex flex-col gap-0.5">
												<UserExpiryCountdown
													expire={user.expire}
													status={user.status}
												/>
												{expireDateLabel ? (
													<span
														dir={numDir}
														className={cn(
															"text-[11px] font-normal text-panel-text-muted [unicode-bidi:isolate]",
															numericClass,
														)}
													>
														{expireDateLabel}
													</span>
												) : null}
											</div>
										}
									/>
									{onHoldDurationLabel && user.status === "on_hold" ? (
										<DetailField
											label={t("usersTable.onHoldDuration")}
											value={
												<span
													dir={numDir}
													className={cn(
														"inline-block [unicode-bidi:isolate]",
														numericClass,
													)}
												>
													{onHoldDurationLabel}
												</span>
											}
										/>
									) : null}
									{onHoldTimeoutLabel ? (
										<DetailField
											label={t("usersTable.onHoldTimeout")}
											value={
												<span
													dir={numDir}
													className={cn(
														"inline-block truncate [unicode-bidi:isolate]",
														numericClass,
													)}
												>
													{onHoldTimeoutLabel}
												</span>
											}
										/>
									) : null}
									{isDetailLoading ? (
										<DetailField
											label={t("usersTable.subUpdatedAt")}
											value={<Skeleton className="h-4 w-28 rounded-md" />}
										/>
									) : subUpdatedLabel ? (
										<DetailField
											label={t("usersTable.subUpdatedAt")}
											value={
												<span
													dir={numDir}
													className={cn(
														"inline-block truncate [unicode-bidi:isolate]",
														numericClass,
													)}
												>
													{subUpdatedLabel}
												</span>
											}
										/>
									) : null}
									{createdLabel ? (
										<DetailField
											label={t("usersTable.createdAt")}
											value={
												<span
													dir={numDir}
													className={cn(
														"inline-block truncate [unicode-bidi:isolate]",
														numericClass,
													)}
												>
													{createdLabel}
												</span>
											}
										/>
									) : null}
									{isDetailLoading ? (
										<DetailField
											label={t("usersTable.subClient")}
											value={<Skeleton className="h-4 w-36 rounded-md" />}
											wide
										/>
									) : detail?.sub_last_user_agent?.trim() ? (
										<DetailField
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
									{detail?.credential_key?.trim() ? (
										<DetailField
											label={t("usersTable.credentialKey")}
											wide
											value={
												<div className="flex min-w-0 items-center justify-between gap-2">
													<span
														dir="ltr"
														title={detail.credential_key.trim()}
														className="min-w-0 flex-1 truncate text-start font-mono text-xs [unicode-bidi:isolate]"
													>
														{detail.credential_key.trim()}
													</span>
													<button
														type="button"
														aria-label={t("copy")}
														title={t("copy")}
														onClick={() =>
															copyContact(
																"credential_key",
																detail.credential_key?.trim() ?? "",
															)
														}
														className={cn(
															"inline-flex size-8 shrink-0 cursor-pointer touch-manipulation items-center justify-center rounded-[8px] border transition-colors max-md:size-11",
															copiedId === "credential_key"
																? "border-green-600/40 bg-green-600/12 text-green-700 dark:border-panel-success/40 dark:bg-panel-success/12 dark:text-panel-success"
																: "border-panel-border/75 bg-panel-surface text-panel-text-muted min-[769px]:hover:border-panel-border-strong min-[769px]:hover:bg-panel-elevated min-[769px]:hover:text-panel-text",
														)}
													>
														{copiedId === "credential_key" ? (
															<Check aria-hidden="true" className="size-3.5" />
														) : (
															<Copy aria-hidden="true" className="size-3.5" />
														)}
													</button>
												</div>
											}
										/>
									) : null}
									{detail?.key_subscription_url?.trim() ? (
										<DetailField
											label={t("usersTable.keySubscriptionUrl")}
											wide
											value={
												<div className="flex min-w-0 items-center justify-between gap-2">
													<span
														dir="ltr"
														title={detail.key_subscription_url.trim()}
														className="min-w-0 flex-1 truncate text-start font-mono text-xs [unicode-bidi:isolate]"
													>
														{detail.key_subscription_url.trim()}
													</span>
													<button
														type="button"
														aria-label={t("copy")}
														title={t("copy")}
														onClick={() =>
															copyContact(
																"key_subscription_url",
																detail.key_subscription_url?.trim() ?? "",
															)
														}
														className={cn(
															"inline-flex size-8 shrink-0 cursor-pointer touch-manipulation items-center justify-center rounded-[8px] border transition-colors max-md:size-11",
															copiedId === "key_subscription_url"
																? "border-green-600/40 bg-green-600/12 text-green-700 dark:border-panel-success/40 dark:bg-panel-success/12 dark:text-panel-success"
																: "border-panel-border/75 bg-panel-surface text-panel-text-muted min-[769px]:hover:border-panel-border-strong min-[769px]:hover:bg-panel-elevated min-[769px]:hover:text-panel-text",
														)}
													>
														{copiedId === "key_subscription_url" ? (
															<Check aria-hidden="true" className="size-3.5" />
														) : (
															<Copy aria-hidden="true" className="size-3.5" />
														)}
													</button>
												</div>
											}
										/>
									) : null}
								</dl>
							</DetailSection>

							<DetailSection title={t("usersTable.sectionOrganizationPlan")}>
								<dl className="m-0 grid grid-cols-1 gap-2 sm:grid-cols-2">
									<DetailField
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
									{hasPrivilegedRole && user.admin_username ? (
										<DetailField
											label={t("usersTable.admin")}
											value={
												<UserAdminChip adminUsername={user.admin_username} />
											}
										/>
									) : null}
									{user.group ? (
										<DetailField
											label={t("groups.group")}
											value={
												<span
													dir="auto"
													className="inline-block max-w-full truncate [unicode-bidi:isolate]"
												>
													<AppleEmojiText>{user.group.name}</AppleEmojiText>
												</span>
											}
										/>
									) : null}
									<DetailField
										label={t("usersTable.userId")}
										value={<LocalizedIdText id={user.id} lang={lang} />}
									/>
									{detail?.auto_delete_in_days &&
									detail.auto_delete_in_days > 0 ? (
										<DetailField
											label={t("usersTable.autoDeleteDays")}
											value={
												<span
													dir={numDir}
													className={cn(
														"inline-block [unicode-bidi:isolate]",
														numericClass,
													)}
												>
													{formatLocalizedDaysCount(
														detail.auto_delete_in_days,
														lang,
													)}
												</span>
											}
										/>
									) : null}
									{nextPlans.length > 0 && firstNextPlan ? (
										<DetailField
											label={t("usersTable.nextPlan")}
											value={
												<span className="inline-flex flex-wrap items-center gap-1.5">
													<span className="inline-flex items-center gap-1">
														{firstNextPlan.data_limit ? (
															<LocalizedBytesText
																bytes={firstNextPlan.data_limit}
																decimals={2}
																lang={lang}
															/>
														) : (
															t("unlimited")
														)}
														{firstNextPlan.expire ? (
															<>
																<span>·</span>
																<span className={numericClass}>
																	{formatLocalizedDuration(
																		firstNextPlan.expire,
																		lang,
																		2,
																	)}
																</span>
															</>
														) : null}
													</span>
													{nextPlans.length > 1 ? (
														<span
															className={cn(
																"rounded-md bg-panel-elevated px-1.5 py-0.5 text-[11px] font-medium text-panel-text-secondary",
																numericClass,
															)}
														>
															{t("usersTable.nextPlanCount", {
																count: formatLocalizedNumber(
																	nextPlans.length,
																	lang,
																	{ useGrouping: false },
																),
															})}
														</span>
													) : null}
												</span>
											}
										/>
									) : null}
									{user.tags && user.tags.length > 0 ? (
										<DetailField
											label={t("tags.title")}
											wide
											value={<TagChips tags={user.tags} limit={12} />}
										/>
									) : null}
								</dl>
							</DetailSection>

							{hasContactSection ? (
								<DetailSection title={t("usersTable.sectionContactNote")}>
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
								</DetailSection>
							) : null}
						</div>

						{footerInspectActions.length > 0 ||
						footerLifecycleActions.length > 0 ||
						deleteAction ? (
							<footer
								role="toolbar"
								aria-label={t("actions")}
								className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-t border-panel-border/70 bg-panel-surface px-4 py-3 sm:px-5"
							>
								<div className="flex flex-wrap items-center gap-1.5">
									{footerInspectActions.map((action) =>
										renderFooterButton(action),
									)}
									{footerLifecycleActions.map((action) =>
										renderFooterButton(action),
									)}
								</div>
								{deleteAction
									? renderFooterButton(deleteAction, { danger: true })
									: null}
							</footer>
						) : null}
					</>
				) : null}
			</DialogContent>
		</Dialog>
	);
};
