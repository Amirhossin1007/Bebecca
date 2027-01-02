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
import {
	LocalizedBytesText,
	LocalizedIdText,
	LocalizedUsagePairText,
} from "components/users/LocalizedNumber";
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
	Phone,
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

const DetailRow: FC<{
	label: ReactNode;
	value: ReactNode;
}> = ({ label, value }) => (
	<div className="flex min-w-0 items-center justify-between gap-4 py-2">
		<dt className="shrink-0 text-start text-xs text-panel-text-muted">
			{label}
		</dt>
		<dd className="m-0 min-w-0 text-end text-[13px] font-medium text-panel-text">
			{value}
		</dd>
	</div>
);

const DetailSection: FC<{
	title: string;
	children: ReactNode;
}> = ({ title, children }) => (
	<section className="flex flex-col gap-2 border-t border-panel-border pt-4 first:border-t-0 first:pt-0">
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
		qrAction,
		footerInspectActions,
		footerLifecycleActions,
		deleteAction,
	} = useMemo(() => {
		if (!user) {
			return {
				editAction: undefined,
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

	const copyValue = (id: string, value: string) => {
		void copyTextToClipboard(value)
			.then(() => {
				setCopiedId(id);
				toast.success(t("copied"), { duration: 1500 });
			})
			.catch(() => toast.error(t("usersTable.copyFailed"), { duration: 1800 }));
	};

	const renderFooterButton = (
		action: RowActionItem,
		options?: { primary?: boolean; danger?: boolean },
	) => (
		<Button
			key={action.id}
			type="button"
			variant={options?.primary ? "default" : "outline"}
			size="sm"
			disabled={action.disabled}
			onClick={() => action.onClick?.()}
			className={cn(
				"h-9 w-full min-w-0 justify-center gap-1.5 rounded-[11px] px-2 text-xs font-semibold max-md:min-h-11",
				options?.primary
					? "border-panel-accent bg-panel-accent text-white min-[769px]:hover:bg-panel-accent-hover min-[769px]:hover:text-white"
					: options?.danger
						? "border-red-600/35 bg-red-600/[0.06] text-red-700 dark:border-red-400/35 dark:bg-red-500/[0.08] dark:text-red-400 min-[769px]:hover:border-red-600/55 min-[769px]:hover:bg-red-600/12"
						: "border-panel-border/85 bg-panel-elevated/25 text-panel-text-secondary min-[769px]:hover:border-panel-border-strong min-[769px]:hover:bg-panel-elevated min-[769px]:hover:text-panel-text",
			)}
		>
			<span
				aria-hidden="true"
				className="inline-flex size-3.5 shrink-0 items-center justify-center [&>svg]:size-3.5"
			>
				{action.icon}
			</span>
			<span className="truncate">{String(action.label)}</span>
		</Button>
	);

	const isDetailLoading = detailQuery.isPending && !detail;
	const detailError = detailQuery.isError ? t("usersTable.loadError") : null;
	const liveIsOnline = useDashboard((state) =>
		user ? state.liveUserStats[user.id]?.is_online : undefined,
	);
	const liveUpload = useDashboard((state) =>
		user ? state.liveUserStats[user.id]?.upload_speed : undefined,
	);
	const liveDownload = useDashboard((state) =>
		user ? state.liveUserStats[user.id]?.download_speed : undefined,
	);
	const effectiveIsOnline = liveIsOnline ?? user?.is_online ?? false;
	const hasLiveSpeed = Boolean(
		user &&
			((liveUpload ?? user.upload_speed ?? 0) > 0 ||
				(liveDownload ?? user.download_speed ?? 0) > 0),
	);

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
	const nextPlans = detail?.next_plans ?? [];
	const firstNextPlan = nextPlans[0];
	const hasContactSection = Boolean(
		detail?.telegram_id?.trim() ||
			detail?.contact_number?.trim() ||
			detail?.note?.trim(),
	);

	const primaryFooterActions: Array<{
		action: RowActionItem;
		primary?: boolean;
	}> = [
		...(editAction ? [{ action: editAction, primary: true }] : []),
		...(qrAction ? [{ action: qrAction }] : []),
		...footerInspectActions.map((action) => ({ action })),
	];
	const secondaryFooterActions: Array<{
		action: RowActionItem;
		danger?: boolean;
	}> = [
		...footerLifecycleActions.map((action) => ({ action })),
		...(deleteAction ? [{ action: deleteAction, danger: true }] : []),
	];
	const gridColsForCount = (count: number) =>
		count >= 4
			? "grid-cols-2 sm:grid-cols-4"
			: count === 3
				? "grid-cols-2 sm:grid-cols-3"
				: count === 2
					? "grid-cols-2"
					: "grid-cols-1";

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
				className="flex max-h-[90dvh] w-[calc(100%-1.5rem)] max-w-[660px] flex-col gap-0 overflow-hidden rounded-[20px] border border-panel-border bg-panel-surface p-0 text-panel-text sm:max-w-[660px]"
			>
				{user ? (
					<>
						<header className="flex shrink-0 items-start justify-between gap-2 border-b border-panel-border px-5 py-4">
							<div className="flex min-w-0 flex-col gap-1.5">
								<div className="flex min-w-0 items-center gap-2">
									<MobileUserOnlineDot user={user} />
									<DialogTitle className="min-w-0 text-start text-base font-bold leading-snug text-panel-text">
										<span
											dir="ltr"
											title={user.username}
											className="inline-block max-w-full truncate align-bottom [unicode-bidi:isolate]"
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

							<div className="flex shrink-0 items-center gap-0.5">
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
									className="rounded-[10px] text-panel-text-muted min-[769px]:hover:bg-panel-elevated min-[769px]:hover:text-panel-text max-md:size-11"
								>
									<X aria-hidden="true" className="size-4" />
								</Button>
							</div>
						</header>

						<div className="min-h-0 flex-1 space-y-5 overflow-y-auto overscroll-contain px-5 py-4">
							{detailError ? (
								<div
									role="alert"
									className="flex flex-wrap items-center justify-between gap-2 rounded-[12px] border border-red-600/35 bg-red-600/[0.08] px-3 py-2 text-start dark:border-panel-danger/35"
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
										className="h-7 shrink-0 gap-1 rounded-[8px] border-red-600/35 px-2.5 text-xs font-semibold text-red-700 dark:text-red-400 max-md:min-h-11"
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
								<dl className="m-0 divide-y divide-panel-border/75">
									{canViewTraffic ? (
										<>
											<DetailRow
												label={t("usersTable.usedVolume")}
												value={
													<LocalizedUsagePairText
														used={user.used_traffic}
														total={user.data_limit}
														lang={lang}
													/>
												}
											/>
											<DetailRow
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
											<DetailRow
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
											{user.lifetime_used_traffic > 0 ? (
												<DetailRow
													label={t("usersTable.lifetimeUsage")}
													value={
														<LocalizedBytesText
															bytes={user.lifetime_used_traffic}
															decimals={2}
															lang={lang}
														/>
													}
												/>
											) : null}
											{user.data_limit_reset_strategy &&
											user.data_limit_reset_strategy !== "no_reset" ? (
												<DetailRow
													label={t("userDialog.periodicUsageReset")}
													value={strategyLabel}
												/>
											) : null}
											{hasLiveSpeed ? (
												<DetailRow
													label={t("usersTable.speed")}
													value={<UserSpeed user={user} inline />}
												/>
											) : null}
										</>
									) : null}
									{isDetailLoading ? (
										<DetailRow
											label={t("usersTable.ipLimit")}
											value={<Skeleton className="h-4 w-16 rounded-md" />}
										/>
									) : (
										<>
											{detail?.ip_limit && detail.ip_limit > 0 ? (
												<DetailRow
													label={t("usersTable.ipLimit")}
													value={
														<span
															dir={numDir}
															className={cn(
																"inline-block [unicode-bidi:isolate]",
																numericClass,
															)}
														>
															{formatLocalizedNumber(detail.ip_limit, lang, {
																useGrouping: false,
															})}
														</span>
													}
												/>
											) : null}
											{detail?.speed_limit_kbps &&
											detail.speed_limit_kbps > 0 ? (
												<DetailRow
													label={t("usersTable.speedLimit")}
													value={
														<span
															dir="ltr"
															className="inline-block rb-tabular tabular-nums [unicode-bidi:isolate]"
														>
															{formatLocalizedSpeedLimit(
																detail.speed_limit_kbps,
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
								<dl className="m-0 divide-y divide-panel-border/75">
									<DetailRow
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
									{detail?.online_count && detail.online_count > 0 ? (
										<DetailRow
											label={t("usersTable.onlineDevices")}
											value={
												<span
													dir={numDir}
													className={cn(
														"inline-block [unicode-bidi:isolate]",
														numericClass,
													)}
												>
													{formatLocalizedNumber(detail.online_count, lang, {
														useGrouping: false,
													})}
												</span>
											}
										/>
									) : null}
									<DetailRow
										label={t("usersTable.expire")}
										value={
											<div className="flex flex-col items-end gap-0.5">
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
										<DetailRow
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
										<DetailRow
											label={t("usersTable.onHoldTimeout")}
											value={
												<span
													dir={numDir}
													className={cn(
														"inline-block [unicode-bidi:isolate]",
														numericClass,
													)}
												>
													{onHoldTimeoutLabel}
												</span>
											}
										/>
									) : null}
									{subUpdatedLabel ? (
										<DetailRow
											label={t("usersTable.subUpdatedAt")}
											value={
												<span
													dir={numDir}
													className={cn(
														"inline-block [unicode-bidi:isolate]",
														numericClass,
													)}
												>
													{subUpdatedLabel}
												</span>
											}
										/>
									) : null}
									{createdLabel ? (
										<DetailRow
											label={t("usersTable.createdAt")}
											value={
												<span
													dir={numDir}
													className={cn(
														"inline-block [unicode-bidi:isolate]",
														numericClass,
													)}
												>
													{createdLabel}
												</span>
											}
										/>
									) : null}
									{detail?.sub_last_user_agent?.trim() ? (
										<DetailRow
											label={t("usersTable.subClient")}
											value={
												<span
													dir="ltr"
													title={detail.sub_last_user_agent}
													className="inline-block max-w-[260px] truncate [unicode-bidi:isolate]"
												>
													{detail.sub_last_user_agent}
												</span>
											}
										/>
									) : null}
								</dl>
							</DetailSection>

							<DetailSection title={t("usersTable.sectionOrganizationPlan")}>
								<dl className="m-0 divide-y divide-panel-border/75">
									<DetailRow
										label={t("usersTable.service")}
										value={
											user.service_name ? (
												<AppleEmojiText>{user.service_name}</AppleEmojiText>
											) : (
												<span className="text-panel-text-muted">
													{t("usersTable.defaultService")}
												</span>
											)
										}
									/>
									{hasPrivilegedRole && user.admin_username ? (
										<DetailRow
											label={t("usersTable.admin")}
											value={
												<UserAdminChip adminUsername={user.admin_username} />
											}
										/>
									) : null}
									{user.group ? (
										<DetailRow
											label={t("groups.group")}
											value={
												<span className="[unicode-bidi:isolate]">
													<AppleEmojiText>{user.group.name}</AppleEmojiText>
												</span>
											}
										/>
									) : null}
									{detail?.auto_delete_in_days &&
									detail.auto_delete_in_days > 0 ? (
										<DetailRow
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
										<DetailRow
											label={t("usersTable.nextPlan")}
											value={
												<span className="inline-flex flex-wrap items-center justify-end gap-1.5">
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
											}
										/>
									) : null}
									{user.tags && user.tags.length > 0 ? (
										<DetailRow
											label={t("tags.title")}
											value={
												<TagChips
													tags={user.tags}
													limit={12}
													className="justify-end"
												/>
											}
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
															copyValue(
																"telegram",
																detail.telegram_id?.trim() ?? "",
															)
														}
														className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-[10px] border border-panel-border/75 bg-panel-elevated/30 px-2.5 text-xs font-medium text-panel-text min-[769px]:hover:bg-panel-elevated max-md:min-h-11"
													>
														<Send
															aria-hidden="true"
															className="size-3.5 text-panel-accent"
														/>
														<span
															dir="ltr"
															className="rb-tabular tabular-nums [unicode-bidi:isolate]"
														>
															{detail.telegram_id.trim()}
														</span>
														{copiedId === "telegram" ? (
															<Check
																aria-hidden="true"
																className="size-3.5 text-green-700 dark:text-panel-success"
															/>
														) : (
															<Copy
																aria-hidden="true"
																className="size-3.5 text-panel-text-muted"
															/>
														)}
													</button>
												) : null}
												{detail?.contact_number?.trim() ? (
													<button
														type="button"
														onClick={() =>
															copyValue(
																"phone",
																detail.contact_number?.trim() ?? "",
															)
														}
														className="inline-flex h-8 cursor-pointer items-center gap-1.5 rounded-[10px] border border-panel-border/75 bg-panel-elevated/30 px-2.5 text-xs font-medium text-panel-text min-[769px]:hover:bg-panel-elevated max-md:min-h-11"
													>
														<Phone
															aria-hidden="true"
															className="size-3.5 text-panel-accent"
														/>
														<span
															dir="ltr"
															className="rb-tabular tabular-nums [unicode-bidi:isolate]"
														>
															{detail.contact_number.trim()}
														</span>
														{copiedId === "phone" ? (
															<Check
																aria-hidden="true"
																className="size-3.5 text-green-700 dark:text-panel-success"
															/>
														) : (
															<Copy
																aria-hidden="true"
																className="size-3.5 text-panel-text-muted"
															/>
														)}
													</button>
												) : null}
											</div>
										) : null}
										{detail?.note?.trim() ? (
											<div className="flex items-start gap-2 text-xs leading-relaxed text-panel-text-secondary">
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

						{primaryFooterActions.length > 0 ||
						secondaryFooterActions.length > 0 ? (
							<footer
								role="toolbar"
								aria-label={t("actions")}
								className="flex shrink-0 flex-col gap-2 border-t border-panel-border bg-panel-surface px-4 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom,0px))] sm:px-5"
							>
								{primaryFooterActions.length > 0 ? (
									<div
										className={cn(
											"grid gap-2",
											gridColsForCount(primaryFooterActions.length),
										)}
									>
										{primaryFooterActions.map(({ action, primary }) =>
											renderFooterButton(action, { primary }),
										)}
									</div>
								) : null}
								{secondaryFooterActions.length > 0 ? (
									<div
										className={cn(
											"grid gap-2",
											gridColsForCount(secondaryFooterActions.length),
										)}
									>
										{secondaryFooterActions.map(({ action, danger }) =>
											renderFooterButton(action, { danger }),
										)}
									</div>
								) : null}
							</footer>
						) : null}
					</>
				) : null}
			</DialogContent>
		</Dialog>
	);
};
