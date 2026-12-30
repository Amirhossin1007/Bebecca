import type { ApexOptions } from "apexcharts";
import { AppleEmojiText } from "components/common/AppleEmojiText";
import { UsageFilter } from "components/UsageFilter";
import { Button } from "components/ui/button";
import { Skeleton } from "components/ui/skeleton";
import { ExpandReveal } from "components/users/table/ExpandReveal";
import {
	getUsageTone,
	USAGE_TONE_BAR_CLASSES,
} from "components/users/userColors";
import { resetStrategy } from "constants/UserSettings";
import type { FilterUsageType } from "contexts/DashboardContext";
import { cn } from "lib/cn";
import {
	Activity,
	BarChart2,
	ChartArea,
	ChartPie,
	ChevronDown,
	ChevronLeft,
	ChevronRight,
	History,
	RotateCcw,
	Server,
} from "lucide-react";
import {
	type FC,
	lazy,
	type ReactNode,
	Suspense,
	useMemo,
	useState,
} from "react";
import { useTranslation } from "react-i18next";

const ReactApexChart = lazy(() => import("react-apexcharts"));
import type { UserListItem } from "types/User";
import {
	buildRelativeTimeParts,
	formatRelativeTimeParts,
} from "utils/dateFormatter";
import { formatBytes } from "utils/formatByte";
import {
	formatLocalizedDateTime,
	formatLocalizedNumber,
	formatLocalizedPercent,
	formatLocalizedRelativeAgo,
	isPersianLanguage,
} from "utils/userFormatting";
import type {
	UserUsageChartType,
	UserUsageNodeRow,
	UserUsageResetLog,
	UserUsageTimeseriesPoint,
} from "./useUserDialogUsage";

type UsageSectionTab = "overview" | "nodes" | "resets";

const TAB_ORDER: readonly UsageSectionTab[] = ["overview", "nodes", "resets"];

type UserUsageTabProps = {
	user?: UserListItem | null;
	usageFilter: string;
	granularity: "day" | "hour";
	chartType: UserUsageChartType;
	onChartTypeChange: (next: UserUsageChartType) => void;
	usage: {
		options: ApexOptions;
		series: number[];
	};
	trendChart: {
		options: ApexOptions;
		series: Array<{ name: string; data: number[] }>;
	};
	timeseries: UserUsageTimeseriesPoint[];
	trendStats: {
		averageBytes: number;
		activeBucketsCount: number;
		totalBucketsCount: number;
		peakPoint: UserUsageTimeseriesPoint | null;
		topNode: UserUsageNodeRow | null;
	};
	usageNodes: UserUsageNodeRow[];
	idleNodes: UserUsageNodeRow[];
	resetLogs: UserUsageResetLog[];
	totalUsageBytes: number;
	loading: boolean;
	onFilterChange: (filter: string, query: FilterUsageType) => void;
};

type SummaryCellProps = {
	label: ReactNode;
	value: ReactNode;
	meta?: ReactNode;
	className?: string;
	onClick?: () => void;
	disabled?: boolean;
};

const SummaryCell: FC<SummaryCellProps> = ({
	label,
	value,
	meta,
	className,
	onClick,
	disabled,
}) => {
	const inner = (
		<div className="flex min-w-0 flex-col gap-1">
			<div className="flex items-center justify-between gap-2 text-[11px] font-medium text-panel-text-muted">
				<span className="truncate">{label}</span>
				{meta ? <span className="shrink-0">{meta}</span> : null}
			</div>
			<div className="min-w-0">{value}</div>
		</div>
	);

	if (onClick) {
		return (
			<button
				type="button"
				disabled={disabled}
				onClick={onClick}
				className={cn(
					"group/cell relative min-w-0 overflow-hidden px-4 py-2.5 text-start transition-[background-color,transform] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] select-none sm:px-5",
					!disabled &&
						"cursor-pointer touch-manipulation active:scale-[0.99] focus-visible:z-10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-panel-accent min-[769px]:hover:bg-panel-accent/[0.04]",
					className,
				)}
			>
				{inner}
			</button>
		);
	}

	return (
		<div
			className={cn(
				"relative min-w-0 overflow-hidden px-4 py-2.5 sm:px-5",
				className,
			)}
		>
			{inner}
		</div>
	);
};

const formatResetTimestamp = (
	log: UserUsageResetLog,
	lang: string,
	fallbackLabel: string,
) => {
	if (log.resetAtUnix !== null) {
		return (
			formatLocalizedDateTime(log.resetAtUnix, lang, { isUnixSeconds: true }) ??
			fallbackLabel
		);
	}
	if (log.resetAt) {
		return formatLocalizedDateTime(log.resetAt, lang) ?? log.resetAt;
	}
	return fallbackLabel;
};

export const UserUsageTab: FC<UserUsageTabProps> = ({
	user,
	usageFilter,
	granularity,
	chartType,
	onChartTypeChange,
	usage,
	trendChart,
	timeseries,
	trendStats,
	usageNodes,
	idleNodes,
	resetLogs,
	totalUsageBytes,
	loading,
	onFilterChange,
}) => {
	const { t, i18n } = useTranslation();
	const lang = i18n.resolvedLanguage || i18n.language || "en";
	const isFa = isPersianLanguage(lang);
	const faNumClass =
		"[font-variant-numeric:normal] [font-feature-settings:normal]";
	const countNumClass = isFa ? faNumClass : "rb-tabular tabular-nums";
	const isRTL = i18n.dir(i18n.language) === "rtl";
	const [activeTab, setActiveTab] = useState<UsageSectionTab>("overview");
	const [showIdleNodes, setShowIdleNodes] = useState(false);
	const DirectionalChevron = isRTL ? ChevronLeft : ChevronRight;

	const quota = useMemo(() => {
		if (!user) return null;
		const used = Math.max(0, user.used_traffic ?? 0);
		const limit = user.data_limit;
		const isUnlimited = limit === null || limit === 0;
		const percent = isUnlimited
			? 0
			: Math.min((used / (limit || 1)) * 100, 100);
		const tone = getUsageTone(percent, isUnlimited);
		const remaining = isUnlimited ? null : Math.max((limit ?? 0) - used, 0);
		const lifetime = Math.max(user.lifetime_used_traffic ?? 0, used);
		const matchedReset = resetStrategy.find(
			(item) => item.value === (user.data_limit_reset_strategy ?? "no_reset"),
		);
		const resetLabel = matchedReset
			? t(`userDialog.resetStrategy${matchedReset.title}`)
			: t("userDialog.resetStrategyNo");

		return {
			used,
			limit,
			isUnlimited,
			percent,
			tone,
			remaining,
			lifetime,
			resetLabel,
			fillRatio:
				used <= 0
					? 0
					: isUnlimited
						? 1
						: Math.min(Math.max(percent, 2), 100) / 100,
		};
	}, [t, user]);

	const totalArchivedResetBytes = useMemo(
		() => resetLogs.reduce((sum, item) => sum + item.usedTrafficAtReset, 0),
		[resetLogs],
	);

	const maxResetBytes = useMemo(
		() =>
			resetLogs.reduce(
				(maxValue, item) => Math.max(maxValue, item.usedTrafficAtReset),
				0,
			),
		[resetLogs],
	);

	const nowUnix = Math.floor(Date.now() / 1000);
	const hasAnyChartData = timeseries.some((item) => item.bytes > 0);
	const activeTabIndex = Math.max(0, TAB_ORDER.indexOf(activeTab));
	const unitPerLabel =
		granularity === "hour"
			? t("usersTable.usageModal.perHour")
			: t("usersTable.usageModal.perDay");

	const renderNodeRows = (
		nodes: UserUsageNodeRow[],
		options?: { limit?: number; onRowSelect?: () => void },
	) => {
		const displayed = options?.limit ? nodes.slice(0, options.limit) : nodes;
		return (
			<div className="divide-y divide-panel-border/55">
				{displayed.map((node, index) => {
					const rowContent = (
						<div className="flex flex-col gap-1.5">
							<div className="flex items-center justify-between gap-3">
								<span className="inline-flex min-w-0 items-center gap-2">
									<span
										dir={isFa ? "rtl" : "ltr"}
										className={cn(
											"w-6 shrink-0 text-center text-[11px] font-semibold text-panel-text-muted [unicode-bidi:isolate]",
											countNumClass,
										)}
									>
										#
										{formatLocalizedNumber(index + 1, lang, {
											useGrouping: false,
										})}
									</span>
									<span
										aria-hidden="true"
										className="size-2 shrink-0 rounded-full transition-transform duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] min-[769px]:group-hover/row:scale-125"
										style={{ backgroundColor: node.color }}
									/>
									<span className="truncate text-xs font-medium text-panel-text sm:text-[13px]">
										<AppleEmojiText>{node.nodeName}</AppleEmojiText>
									</span>
								</span>
								<span className="inline-flex shrink-0 items-center gap-1.5 text-xs font-semibold text-panel-text">
									<span
										dir="ltr"
										className="rb-tabular tabular-nums [unicode-bidi:isolate]"
									>
										{formatBytes(node.bytes, 2)}
									</span>
									<span
										dir="ltr"
										className={cn(
											"font-normal text-panel-text-muted [unicode-bidi:isolate]",
											countNumClass,
										)}
									>
										(
										{formatLocalizedPercent(
											Math.round(node.percent * 10) / 10,
											lang,
											{ maximumFractionDigits: 1 },
										)}
										)
									</span>
								</span>
							</div>
							<div className="h-[3px] w-full overflow-hidden rounded-full bg-panel-elevated/90">
								<div
									className="h-full w-full origin-left [&:dir(rtl)]:origin-right rounded-full transition-transform duration-[220ms] ease-[cubic-bezier(0.23,1,0.32,1)] motion-reduce:transition-none"
									style={{
										transform: `scaleX(${node.bytes > 0 ? Math.min(Math.max(node.percent, 2), 100) / 100 : 0})`,
										backgroundColor: node.color,
									}}
								/>
							</div>
						</div>
					);

					if (options?.onRowSelect) {
						return (
							<button
								key={`${node.nodeId ?? "master"}-${node.nodeName}`}
								type="button"
								onClick={options.onRowSelect}
								className="group/row relative block w-full cursor-pointer touch-manipulation overflow-hidden px-4 py-2.5 text-start transition-[background-color,transform] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] active:scale-[0.995] focus-visible:z-10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-panel-accent min-[769px]:hover:bg-panel-elevated/45 sm:px-5"
							>
								{rowContent}
							</button>
						);
					}

					return (
						<div
							key={`${node.nodeId ?? "master"}-${node.nodeName}`}
							className="group/row relative overflow-hidden px-4 py-2.5 sm:px-5"
						>
							{rowContent}
						</div>
					);
				})}
			</div>
		);
	};

	return (
		<div className="flex flex-col gap-3">
			<UsageFilter
				defaultValue={usageFilter}
				pickerClassName="w-full md:justify-between"
				onChange={onFilterChange}
			/>

			<section
				className="overflow-hidden rounded-[20px] border border-panel-border bg-panel-surface shadow-xs"
				aria-label={t("usersTable.usageModal.rangeUsage")}
			>
				<div>
					<div className="flex flex-col gap-2.5 px-4 py-3 sm:px-5">
						<div className="flex flex-wrap items-start justify-between gap-3">
							<div className="flex min-w-0 flex-col gap-1">
								<div className="flex items-center gap-2">
									<span className="text-[11px] font-medium text-panel-text-muted">
										{t("usersTable.usageModal.rangeUsage")}
									</span>
									<span className="inline-flex items-center rounded-full bg-panel-elevated/80 px-2 py-0.5 text-[10px] font-medium text-panel-text-secondary">
										{granularity === "hour"
											? t("usersTable.usageModal.hourly")
											: t("usersTable.usageModal.daily")}
									</span>
								</div>
								<div className="flex flex-wrap items-baseline gap-2">
									<span
										dir="ltr"
										className="text-[1.625rem] font-bold leading-none text-panel-text rb-tabular tabular-nums sm:text-[1.75rem] [unicode-bidi:isolate]"
									>
										{formatBytes(totalUsageBytes, 2)}
									</span>
									{trendStats.totalBucketsCount > 0 ? (
										<span
											className={cn(
												"text-[11px] text-panel-text-muted",
												countNumClass,
											)}
										>
											{t("usersTable.usageModal.intervalsCount", {
												count: formatLocalizedNumber(
													trendStats.totalBucketsCount,
													lang,
													{ useGrouping: false },
												),
											})}
										</span>
									) : null}
								</div>
							</div>

							{quota ? (
								<div className="flex min-w-0 flex-col items-start gap-1 text-[11px] sm:items-end">
									<div className="flex items-center gap-1.5 text-panel-text-secondary">
										<span className="text-panel-text-muted">
											{t("usersTable.usageModal.currentCycle")}:
										</span>
										<span
											dir="ltr"
											className="font-semibold text-panel-text rb-tabular tabular-nums [unicode-bidi:isolate]"
										>
											{formatBytes(quota.used, 2)} /{" "}
											{quota.isUnlimited
												? "∞"
												: formatBytes(quota.limit ?? 0, 2)}
										</span>
									</div>
									<div className="flex flex-wrap items-center gap-x-2.5 gap-y-0.5 text-panel-text-muted rb-tabular tabular-nums">
										<span>
											{t("usersTable.remainingTraffic")}:{" "}
											<span
												dir="ltr"
												className="font-medium text-panel-text-secondary [unicode-bidi:isolate]"
											>
												{quota.remaining === null
													? "∞"
													: formatBytes(quota.remaining, 2)}
											</span>
										</span>
										<span aria-hidden="true">·</span>
										<span>
											{t("usersTable.lifetimeUsage")}:{" "}
											<span
												dir="ltr"
												className="font-medium text-panel-text-secondary [unicode-bidi:isolate]"
											>
												{formatBytes(quota.lifetime, 2)}
											</span>
										</span>
										<span aria-hidden="true">·</span>
										<span>{quota.resetLabel}</span>
									</div>
								</div>
							) : null}
						</div>

						{quota ? (
							<div className="h-1 w-full overflow-hidden rounded-full bg-panel-elevated/85">
								<div
									className={cn(
										"h-full w-full origin-left [&:dir(rtl)]:origin-right rounded-full transition-transform duration-[220ms] ease-[cubic-bezier(0.23,1,0.32,1)] motion-reduce:transition-none",
										USAGE_TONE_BAR_CLASSES[quota.tone],
									)}
									style={{ transform: `scaleX(${quota.fillRatio})` }}
								/>
							</div>
						) : null}
					</div>

					<div className="grid grid-cols-2 border-t border-panel-border/60 sm:grid-cols-3">
						<SummaryCell
							className="border-e border-panel-border/60"
							label={t("usersTable.usageModal.averageUsage")}
							meta={
								trendStats.totalBucketsCount > 0 ? (
									<span
										dir={isFa ? "rtl" : "ltr"}
										className={cn("[unicode-bidi:isolate]", countNumClass)}
									>
										{formatLocalizedNumber(
											trendStats.activeBucketsCount,
											lang,
											{ useGrouping: false },
										)}
										{isFa ? " از " : "/"}
										{formatLocalizedNumber(trendStats.totalBucketsCount, lang, {
											useGrouping: false,
										})}
									</span>
								) : undefined
							}
							value={
								<div className="flex flex-wrap items-baseline gap-1.5">
									<span
										dir="ltr"
										className="text-sm font-semibold text-panel-text rb-tabular tabular-nums sm:text-[15px] [unicode-bidi:isolate]"
									>
										{formatBytes(Math.round(trendStats.averageBytes), 2)}
									</span>
									<span className="truncate text-[11px] text-panel-text-muted">
										{unitPerLabel}
									</span>
								</div>
							}
						/>

						<SummaryCell
							className="sm:border-e sm:border-panel-border/60"
							label={t("usersTable.usageModal.peakUsage")}
							value={
								<div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5">
									<span
										dir="ltr"
										className="text-sm font-semibold text-panel-text rb-tabular tabular-nums sm:text-[15px] [unicode-bidi:isolate]"
									>
										{trendStats.peakPoint
											? formatBytes(trendStats.peakPoint.bytes, 2)
											: "—"}
									</span>
									{trendStats.peakPoint ? (
										<span
											dir={isFa ? "rtl" : "ltr"}
											className={cn(
												"text-[11px] text-panel-text-muted [unicode-bidi:isolate]",
												countNumClass,
											)}
										>
											{trendStats.peakPoint.label}
										</span>
									) : null}
								</div>
							}
						/>

						<SummaryCell
							className="col-span-2 border-t border-panel-border/60 sm:col-span-1 sm:border-t-0"
							label={t("usersTable.usageModal.topNode")}
							disabled={usageNodes.length === 0}
							onClick={
								usageNodes.length > 0 ? () => setActiveTab("nodes") : undefined
							}
							meta={
								trendStats.topNode ? (
									<span className="inline-flex items-center gap-0.5">
										<span
											dir="ltr"
											className={cn("[unicode-bidi:isolate]", countNumClass)}
										>
											{formatLocalizedPercent(
												Math.round(trendStats.topNode.percent * 10) / 10,
												lang,
												{ maximumFractionDigits: 1 },
											)}
										</span>
										<DirectionalChevron
											aria-hidden="true"
											className="size-3 text-panel-text-muted transition-transform duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] min-[769px]:group-hover/cell:text-panel-text"
										/>
									</span>
								) : undefined
							}
							value={
								<div className="flex items-center justify-between gap-2">
									<span className="min-w-0 truncate text-sm font-semibold text-panel-text sm:text-[15px]">
										{trendStats.topNode ? (
											<AppleEmojiText>
												{trendStats.topNode.nodeName}
											</AppleEmojiText>
										) : (
											"—"
										)}
									</span>
									{trendStats.topNode ? (
										<span
											dir="ltr"
											className="shrink-0 text-[11px] font-medium text-panel-text-muted rb-tabular tabular-nums [unicode-bidi:isolate]"
										>
											{formatBytes(trendStats.topNode.bytes, 2)}
										</span>
									) : null}
								</div>
							}
						/>
					</div>
				</div>
			</section>

			<div
				role="tablist"
				aria-label={t("usersTable.usageHistory")}
				className="relative grid grid-cols-3 rounded-[14px] border border-panel-border/80 bg-panel-elevated/45 p-1"
			>
				<div
					aria-hidden="true"
					className="pointer-events-none absolute top-1 bottom-1 start-1 w-[calc((100%-8px)/3)] rounded-[10px] bg-panel-surface shadow-xs ring-1 ring-panel-border/45 transition-transform duration-[220ms] ease-[cubic-bezier(0.23,1,0.32,1)] motion-reduce:transition-none"
					style={{
						transform: `translate3d(${(isRTL ? -1 : 1) * activeTabIndex * 100}%, 0, 0)`,
					}}
				/>
				{(
					[
						{
							id: "overview",
							label: t("usersTable.usageModal.tabs.overview"),
							icon: Activity,
							badge: null,
						},
						{
							id: "nodes",
							label: t("usersTable.usageModal.tabs.nodes"),
							icon: Server,
							badge: usageNodes.length,
						},
						{
							id: "resets",
							label: t("usersTable.usageModal.tabs.resets"),
							icon: History,
							badge: resetLogs.length,
						},
					] as const
				).map((item) => {
					const Icon = item.icon;
					const selected = activeTab === item.id;
					return (
						<button
							key={item.id}
							id={`usage-tab-${item.id}`}
							type="button"
							role="tab"
							aria-selected={selected}
							aria-controls={`usage-panel-${item.id}`}
							onClick={() => setActiveTab(item.id)}
							className={cn(
								"relative z-[1] flex min-h-9 min-w-0 cursor-pointer touch-manipulation items-center justify-center gap-1 rounded-[10px] px-1.5 text-[11px] font-medium transition-colors duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] select-none active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-panel-accent sm:gap-1.5 sm:px-2 sm:text-xs max-md:min-h-11",
								selected
									? "text-panel-text"
									: "text-panel-text-secondary min-[769px]:hover:text-panel-text",
							)}
						>
							<Icon aria-hidden="true" className="size-3.5 shrink-0" />
							<span className="truncate">{item.label}</span>
							{item.badge !== null ? (
								<span
									dir={isFa ? "rtl" : "ltr"}
									className={cn(
										"inline-flex min-w-4 shrink-0 items-center justify-center rounded-full px-1 py-0.5 text-[10px] font-semibold leading-none transition-colors duration-150 sm:px-1.5 [unicode-bidi:isolate]",
										countNumClass,
										selected
											? "bg-panel-accent/15 text-panel-accent"
											: "bg-panel-surface/70 text-panel-text-muted",
									)}
								>
									{formatLocalizedNumber(item.badge, lang, {
										useGrouping: false,
									})}
								</span>
							) : null}
						</button>
					);
				})}
			</div>

			<div
				key={activeTab}
				role="tabpanel"
				id={`usage-panel-${activeTab}`}
				aria-labelledby={`usage-tab-${activeTab}`}
				className="rb-tab-enter min-w-0"
			>
				{loading ? (
					<div className="overflow-hidden rounded-[20px] border border-panel-border bg-panel-surface p-4 shadow-xs sm:p-5">
						<div className="flex flex-col gap-3">
							<Skeleton className="h-[200px] w-full rounded-[14px]" />
							<Skeleton className="h-10 w-full rounded-[12px]" />
							<Skeleton className="h-10 w-full rounded-[12px]" />
						</div>
					</div>
				) : activeTab === "overview" ? (
					<section className="overflow-hidden rounded-[20px] border border-panel-border bg-panel-surface shadow-xs">
						<div>
							<div className="flex flex-col gap-2 px-4 pt-3.5 pb-2 sm:px-5">
								<div className="flex flex-wrap items-center justify-between gap-2">
									<span className="text-xs font-semibold text-panel-text">
										{granularity === "hour"
											? t("usersTable.usageModal.hourlyTrend")
											: t("usersTable.usageModal.dailyTrend")}
									</span>
									<div className="inline-flex items-center gap-0.5 rounded-[10px] border border-panel-border/75 bg-panel-elevated/55 p-0.5">
										<button
											type="button"
											aria-pressed={chartType === "area"}
											onClick={() => onChartTypeChange("area")}
											className={cn(
												"inline-flex h-7 cursor-pointer touch-manipulation items-center gap-1 rounded-[7px] px-2 text-[11px] font-medium transition-[background-color,color,transform] duration-150 active:scale-[0.97] max-md:min-h-9",
												chartType === "area"
													? "bg-panel-surface text-panel-text shadow-2xs"
													: "text-panel-text-muted min-[769px]:hover:text-panel-text",
											)}
										>
											<ChartArea aria-hidden="true" className="size-3" />
											<span>{t("usersTable.usageModal.chartArea")}</span>
										</button>
										<button
											type="button"
											aria-pressed={chartType === "bar"}
											onClick={() => onChartTypeChange("bar")}
											className={cn(
												"inline-flex h-7 cursor-pointer touch-manipulation items-center gap-1 rounded-[7px] px-2 text-[11px] font-medium transition-[background-color,color,transform] duration-150 active:scale-[0.97] max-md:min-h-9",
												chartType === "bar"
													? "bg-panel-surface text-panel-text shadow-2xs"
													: "text-panel-text-muted min-[769px]:hover:text-panel-text",
											)}
										>
											<BarChart2 aria-hidden="true" className="size-3" />
											<span>{t("usersTable.usageModal.chartBar")}</span>
										</button>
									</div>
								</div>

								{hasAnyChartData ? (
									<div dir="ltr" className="w-full overflow-hidden">
										<Suspense
											fallback={
												<Skeleton className="h-[180px] w-full rounded-[12px]" />
											}
										>
											<ReactApexChart
												key={chartType}
												options={trendChart.options}
												series={trendChart.series}
												type={chartType}
												height={180}
											/>
										</Suspense>
									</div>
								) : (
									<div className="flex flex-col items-center justify-center gap-2 py-8 text-center">
										<ChartArea
											aria-hidden="true"
											className="size-5 text-panel-text-muted"
										/>
										<p className="text-xs font-medium text-panel-text-secondary">
											{t("noData")}
										</p>
									</div>
								)}
							</div>

							{usageNodes.length > 0 ? (
								<div className="border-t border-panel-border/60">
									<div className="flex items-center justify-between gap-2 px-4 pt-3 pb-1 sm:px-5">
										<span className="text-xs font-semibold text-panel-text">
											{t("usersTable.usageModal.nodeBreakdown")}
										</span>
										{usageNodes.length > 4 ? (
											<button
												type="button"
												onClick={() => setActiveTab("nodes")}
												className="inline-flex cursor-pointer touch-manipulation items-center gap-0.5 text-xs font-medium text-panel-accent transition-colors min-[769px]:hover:text-panel-accent-hover active:scale-[0.97]"
											>
												<span>
													{t("usersTable.usageModal.viewAllNodes", {
														count: formatLocalizedNumber(
															usageNodes.length,
															lang,
															{ useGrouping: false },
														),
													})}
												</span>
												<DirectionalChevron
													aria-hidden="true"
													className="size-3.5"
												/>
											</button>
										) : null}
									</div>
									{renderNodeRows(usageNodes, {
										limit: 4,
										onRowSelect: () => setActiveTab("nodes"),
									})}
								</div>
							) : null}
						</div>
					</section>
				) : activeTab === "nodes" ? (
					usageNodes.length === 0 && idleNodes.length === 0 ? (
						<div className="flex flex-col items-center justify-center gap-2 overflow-hidden rounded-[20px] border border-panel-border bg-panel-surface px-4 py-10 text-center shadow-xs">
							<div className="flex size-10 items-center justify-center rounded-[12px] bg-panel-elevated text-panel-text-muted">
								<ChartPie aria-hidden="true" className="size-5" />
							</div>
							<p className="text-sm font-medium text-panel-text-secondary">
								{t("noData")}
							</p>
						</div>
					) : (
						<div className="flex flex-col gap-3">
							<section className="overflow-hidden rounded-[20px] border border-panel-border bg-panel-surface shadow-xs">
								<div>
									{usageNodes.length > 0 ? (
										<div className="grid grid-cols-1 md:grid-cols-[204px_minmax(0,1fr)]">
											<div className="flex items-center justify-center border-b border-panel-border/60 p-4 md:border-b-0 md:border-e">
												<Suspense
													fallback={
														<Skeleton className="size-[160px] rounded-full" />
													}
												>
													<ReactApexChart
														options={usage.options}
														series={usage.series}
														type="donut"
														height={184}
													/>
												</Suspense>
											</div>
											<div className="min-w-0">
												{renderNodeRows(usageNodes)}
											</div>
										</div>
									) : (
										<div className="px-4 py-8 text-center text-xs font-medium text-panel-text-secondary">
											{t("noData")}
										</div>
									)}
								</div>
							</section>

							{idleNodes.length > 0 ? (
								<div className="flex flex-col">
									<Button
										type="button"
										variant="ghost"
										size="sm"
										aria-expanded={showIdleNodes}
										onClick={() => setShowIdleNodes((prev) => !prev)}
										className="h-8 w-fit gap-1.5 rounded-[10px] px-2.5 text-xs font-medium text-panel-text-secondary transition-[background-color,color,transform] duration-150 active:scale-[0.97] min-[769px]:hover:bg-panel-elevated min-[769px]:hover:text-panel-text max-md:min-h-11"
									>
										<span>
											{t("usersTable.usageModal.idleNodes", {
												count: formatLocalizedNumber(idleNodes.length, lang, {
													useGrouping: false,
												}),
											})}
										</span>
										<ChevronDown
											aria-hidden="true"
											className={cn(
												"size-3.5 transition-transform duration-200 ease-[cubic-bezier(0.23,1,0.32,1)]",
												showIdleNodes && "rotate-180",
											)}
										/>
									</Button>
									<ExpandReveal open={showIdleNodes}>
										<div className="grid grid-cols-1 gap-1.5 pt-2 sm:grid-cols-2">
											{idleNodes.map((node) => (
												<div
													key={`idle-${node.nodeId ?? "master"}-${node.nodeName}`}
													className="relative flex items-center justify-between gap-2 overflow-hidden rounded-[12px] border border-panel-border/65 bg-panel-surface/65 px-3 py-2 text-xs"
												>
													<span className="truncate text-panel-text-secondary">
														<AppleEmojiText>{node.nodeName}</AppleEmojiText>
													</span>
													<span
														dir="ltr"
														className="shrink-0 font-medium text-panel-text-muted rb-tabular tabular-nums [unicode-bidi:isolate]"
													>
														0 B
													</span>
												</div>
											))}
										</div>
									</ExpandReveal>
								</div>
							) : null}
						</div>
					)
				) : (
					<section className="overflow-hidden rounded-[20px] border border-panel-border bg-panel-surface shadow-xs">
						<div>
							<div className="grid grid-cols-2">
								<SummaryCell
									className="border-e border-panel-border/60"
									label={t("usersTable.usageModal.resetCountLabel")}
									value={
										<span
											dir={isFa ? "rtl" : "ltr"}
											className={cn(
												"text-sm font-semibold text-panel-text sm:text-[15px] [unicode-bidi:isolate]",
												countNumClass,
											)}
										>
											{formatLocalizedNumber(resetLogs.length, lang, {
												useGrouping: false,
											})}
										</span>
									}
								/>
								<SummaryCell
									label={t("usersTable.usageModal.archivedResetTotal")}
									value={
										<span
											dir="ltr"
											className="text-sm font-semibold text-panel-text rb-tabular tabular-nums sm:text-[15px] [unicode-bidi:isolate]"
										>
											{formatBytes(totalArchivedResetBytes, 2)}
										</span>
									}
								/>
							</div>

							{resetLogs.length === 0 ? (
								<div className="flex flex-col items-center justify-center gap-2 border-t border-panel-border/60 px-4 py-10 text-center">
									<div className="flex size-10 items-center justify-center rounded-[12px] bg-panel-elevated text-panel-text-muted">
										<RotateCcw aria-hidden="true" className="size-5" />
									</div>
									<p className="text-sm font-medium text-panel-text-secondary">
										{t("usersTable.usageModal.noResets")}
									</p>
								</div>
							) : (
								<div className="divide-y divide-panel-border/55 border-t border-panel-border/60">
									{resetLogs.map((entry, idx) => {
										const relativeText =
											entry.resetAtUnix !== null
												? isFa
													? formatLocalizedRelativeAgo(
															nowUnix - entry.resetAtUnix,
															lang,
														)
													: formatRelativeTimeParts(
															buildRelativeTimeParts(
																entry.resetAtUnix,
																nowUnix,
															),
															{ compact: true },
														)
												: "";
										const fillRatio =
											maxResetBytes > 0
												? Math.min(
														Math.max(
															entry.usedTrafficAtReset / maxResetBytes,
															entry.usedTrafficAtReset > 0 ? 0.04 : 0,
														),
														1,
													)
												: 0;
										return (
											<div
												key={entry.id}
												className="group/row relative flex flex-col gap-1.5 overflow-hidden px-4 py-3 sm:px-5"
											>
												<div className="flex flex-wrap items-center justify-between gap-2">
													<div className="flex min-w-0 flex-wrap items-center gap-2.5">
														<span
															aria-hidden="true"
															className="size-1.5 shrink-0 rounded-full bg-panel-accent transition-transform duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] min-[769px]:group-hover/row:scale-125"
														/>
														<span
															dir={isFa ? "rtl" : "ltr"}
															className={cn(
																"inline-flex shrink-0 items-center rounded-md bg-panel-elevated/75 px-1.5 py-0.5 text-[11px] font-semibold leading-none text-panel-text-muted [unicode-bidi:isolate]",
																countNumClass,
															)}
														>
															#
															{formatLocalizedNumber(
																resetLogs.length - idx,
																lang,
																{ useGrouping: false },
															)}
														</span>
														<span
															dir={isFa ? "rtl" : "ltr"}
															className={cn(
																"truncate text-xs font-medium text-panel-text [unicode-bidi:isolate]",
																countNumClass,
															)}
														>
															{formatResetTimestamp(
																entry,
																lang,
																t("usersTable.usageModal.unknownResetTime"),
															)}
														</span>
														{relativeText ? (
															<span
																className={cn(
																	"text-[11px] text-panel-text-muted",
																	countNumClass,
																)}
															>
																{isFa ? (
																	`(${relativeText})`
																) : (
																	<>
																		(
																		<span
																			dir="ltr"
																			className="inline-block rb-tabular tabular-nums [unicode-bidi:isolate]"
																		>
																			{relativeText}
																		</span>{" "}
																		{t("usersTable.usageModal.ago")})
																	</>
																)}
															</span>
														) : null}
													</div>
													<span
														dir="ltr"
														className="shrink-0 text-xs font-semibold text-panel-text rb-tabular tabular-nums [unicode-bidi:isolate]"
													>
														{formatBytes(entry.usedTrafficAtReset, 2)}
													</span>
												</div>
												<div className="h-[3px] w-full overflow-hidden rounded-full bg-panel-elevated/90">
													<div
														className="h-full w-full origin-left [&:dir(rtl)]:origin-right rounded-full bg-panel-accent/75 transition-transform duration-[220ms] ease-[cubic-bezier(0.23,1,0.32,1)] motion-reduce:transition-none"
														style={{ transform: `scaleX(${fillRatio})` }}
													/>
												</div>
											</div>
										);
									})}
								</div>
							)}
						</div>
					</section>
				)}
			</div>
		</div>
	);
};
