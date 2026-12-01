import type { ApexOptions } from "apexcharts";
import { AppleEmojiText } from "components/common/AppleEmojiText";
import { UsageFilter } from "components/UsageFilter";
import { Button } from "components/ui/button";
import { Skeleton } from "components/ui/skeleton";
import {
	getUsageTone,
	USAGE_TONE_BAR_CLASSES,
} from "components/users/userColors";
import { resetStrategy } from "constants/UserSettings";
import type { FilterUsageType } from "contexts/DashboardContext";
import dayjs from "dayjs";
import { cn } from "lib/cn";
import {
	Activity,
	BarChart2,
	ChartArea,
	ChartPie,
	ChevronDown,
	History,
	RotateCcw,
	Server,
} from "lucide-react";
import { type FC, useMemo, useState } from "react";
import ReactApexChart from "react-apexcharts";
import { useTranslation } from "react-i18next";
import type { UserListItem } from "types/User";
import {
	buildRelativeTimeParts,
	formatRelativeTimeParts,
} from "utils/dateFormatter";
import { formatBytes } from "utils/formatByte";
import type {
	UserUsageChartType,
	UserUsageNodeRow,
	UserUsageResetLog,
	UserUsageTimeseriesPoint,
} from "./useUserDialogUsage";

type UsageSectionTab = "overview" | "nodes" | "resets";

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

const formatResetTimestamp = (
	log: UserUsageResetLog,
	fallbackLabel: string,
) => {
	if (log.resetAtUnix !== null) {
		return dayjs.unix(log.resetAtUnix).local().format("YYYY-MM-DD HH:mm");
	}
	if (log.resetAt) return log.resetAt;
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
	const { t } = useTranslation();
	const [activeTab, setActiveTab] = useState<UsageSectionTab>("overview");
	const [showIdleNodes, setShowIdleNodes] = useState(false);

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
			fillWidth:
				used <= 0 ? "0%" : isUnlimited ? "100%" : `${Math.max(percent, 2)}%`,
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
	const unitPerLabel =
		granularity === "hour"
			? t("usersTable.usageModal.perHour")
			: t("usersTable.usageModal.perDay");

	const renderNodeList = (nodes: UserUsageNodeRow[], limitCount?: number) => {
		const displayed = limitCount ? nodes.slice(0, limitCount) : nodes;
		return (
			<div className="divide-y divide-panel-border/60 rounded-[14px] border border-panel-border bg-panel-elevated/25">
				{displayed.map((node, index) => (
					<div
						key={`${node.nodeId ?? "master"}-${node.nodeName}`}
						className="flex flex-col gap-1.5 px-3.5 py-2.5"
					>
						<div className="flex items-center justify-between gap-3">
							<span className="inline-flex min-w-0 items-center gap-2">
								<span
									dir="ltr"
									className="inline-flex w-5 shrink-0 items-center justify-center rounded-[6px] bg-panel-elevated px-1 py-0.5 text-[11px] font-semibold text-panel-text-muted rb-tabular tabular-nums [unicode-bidi:isolate]"
								>
									#{index + 1}
								</span>
								<span
									aria-hidden="true"
									className="size-2.5 shrink-0 rounded-full"
									style={{ backgroundColor: node.color }}
								/>
								<span className="truncate text-xs font-medium text-panel-text sm:text-[13px]">
									<AppleEmojiText>{node.nodeName}</AppleEmojiText>
								</span>
							</span>
							<span
								dir="ltr"
								className="shrink-0 text-xs font-semibold text-panel-text rb-tabular tabular-nums [unicode-bidi:isolate]"
							>
								{formatBytes(node.bytes, 2)}{" "}
								<span className="font-normal text-panel-text-muted">
									({Math.round(node.percent * 10) / 10}%)
								</span>
							</span>
						</div>
						<div className="h-1.5 w-full overflow-hidden rounded-full bg-panel-elevated">
							<div
								className="h-full rounded-full transition-[width] duration-300 ease-[cubic-bezier(0.23,1,0.32,1)]"
								style={{
									width:
										node.bytes > 0 ? `${Math.max(node.percent, 2)}%` : "0%",
									backgroundColor: node.color,
								}}
							/>
						</div>
					</div>
				))}
			</div>
		);
	};

	return (
		<div className="flex flex-col gap-3.5">
			<div className="flex flex-wrap items-center justify-between gap-3">
				<div className="flex min-w-0 flex-col gap-1">
					<div className="flex items-center gap-2">
						<span className="text-[11px] font-medium text-panel-text-muted">
							{t("usersTable.usageModal.rangeUsage")}
						</span>
						<span className="inline-flex items-center rounded-[7px] border border-panel-border bg-panel-elevated/60 px-1.5 py-0.5 text-[10px] font-medium text-panel-text-secondary">
							{granularity === "hour"
								? t("usersTable.usageModal.hourly")
								: t("usersTable.usageModal.daily")}
						</span>
					</div>
					<span
						dir="ltr"
						className="text-xl font-bold leading-none tracking-[-0.02em] text-panel-text rb-tabular tabular-nums [unicode-bidi:isolate]"
					>
						{formatBytes(totalUsageBytes, 2)}
					</span>
				</div>
				<UsageFilter defaultValue={usageFilter} onChange={onFilterChange} />
			</div>

			{quota && (
				<div className="flex flex-col gap-2.5 rounded-[14px] border border-panel-border bg-panel-elevated/30 px-3.5 py-3">
					<div className="flex flex-wrap items-center justify-between gap-2 text-xs">
						<div className="flex min-w-0 items-center gap-1.5">
							<span className="font-medium text-panel-text-muted">
								{t("usersTable.usageModal.currentCycle")}:
							</span>
							<span
								dir="ltr"
								className="font-semibold text-panel-text rb-tabular tabular-nums [unicode-bidi:isolate]"
							>
								{formatBytes(quota.used, 2)} /{" "}
								{quota.isUnlimited ? "∞" : formatBytes(quota.limit ?? 0, 2)}
							</span>
						</div>
						<div className="flex flex-wrap items-center gap-3 text-[11px] text-panel-text-secondary rb-tabular tabular-nums">
							<span>
								{t("usersTable.remainingTraffic")}:{" "}
								<strong
									dir="ltr"
									className="inline-block font-semibold text-panel-text [unicode-bidi:isolate]"
								>
									{quota.remaining === null
										? "∞"
										: formatBytes(quota.remaining, 2)}
								</strong>
							</span>
							<span>
								{t("usersTable.lifetimeUsage")}:{" "}
								<strong
									dir="ltr"
									className="inline-block font-semibold text-panel-text [unicode-bidi:isolate]"
								>
									{formatBytes(quota.lifetime, 2)}
								</strong>
							</span>
							<span>
								{t("userDialog.periodicUsageReset")}:{" "}
								<strong className="font-semibold text-panel-text">
									{quota.resetLabel}
								</strong>
							</span>
						</div>
					</div>
					<div className="h-1.5 w-full overflow-hidden rounded-full bg-panel-elevated">
						<div
							className={cn(
								"h-full rounded-full transition-[width] duration-300 ease-[cubic-bezier(0.23,1,0.32,1)]",
								USAGE_TONE_BAR_CLASSES[quota.tone],
							)}
							style={{ width: quota.fillWidth }}
						/>
					</div>
				</div>
			)}

			<div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
				<div className="flex min-w-0 flex-col justify-between gap-1 rounded-[14px] border border-panel-border bg-panel-elevated/30 px-3 py-2.5">
					<span className="truncate text-[11px] font-medium text-panel-text-muted">
						{t("usersTable.usageModal.rangeUsage")}
					</span>
					<span
						dir="ltr"
						className="truncate text-start text-sm font-semibold text-panel-text rb-tabular tabular-nums [unicode-bidi:isolate]"
					>
						{formatBytes(totalUsageBytes, 2)}
					</span>
					<span className="truncate text-[11px] text-panel-text-muted rb-tabular tabular-nums">
						{trendStats.totalBucketsCount > 0
							? t("usersTable.usageModal.intervalsCount", {
									count: trendStats.totalBucketsCount,
								})
							: `${usageNodes.length} ${t("usersTable.usageModal.nodesLabel")}`}
					</span>
				</div>

				<div className="flex min-w-0 flex-col justify-between gap-1 rounded-[14px] border border-panel-border bg-panel-elevated/30 px-3 py-2.5">
					<span className="truncate text-[11px] font-medium text-panel-text-muted">
						{t("usersTable.usageModal.averageUsage")}
					</span>
					<span
						dir="ltr"
						className="truncate text-start text-sm font-semibold text-panel-text rb-tabular tabular-nums [unicode-bidi:isolate]"
					>
						{formatBytes(Math.round(trendStats.averageBytes), 2)}
					</span>
					<span className="truncate text-[11px] text-panel-text-muted rb-tabular tabular-nums">
						{unitPerLabel}
						{trendStats.totalBucketsCount > 0
							? ` · ${trendStats.activeBucketsCount}/${trendStats.totalBucketsCount}`
							: ""}
					</span>
				</div>

				<div className="flex min-w-0 flex-col justify-between gap-1 rounded-[14px] border border-panel-border bg-panel-elevated/30 px-3 py-2.5">
					<span className="truncate text-[11px] font-medium text-panel-text-muted">
						{t("usersTable.usageModal.peakUsage")}
					</span>
					<span
						dir="ltr"
						className="truncate text-start text-sm font-semibold text-panel-text rb-tabular tabular-nums [unicode-bidi:isolate]"
					>
						{trendStats.peakPoint
							? formatBytes(trendStats.peakPoint.bytes, 2)
							: "—"}
					</span>
					<span
						dir="ltr"
						className="truncate text-start text-[11px] text-panel-text-muted rb-tabular tabular-nums [unicode-bidi:isolate]"
					>
						{trendStats.peakPoint ? trendStats.peakPoint.label : "—"}
					</span>
				</div>

				<div className="flex min-w-0 flex-col justify-between gap-1 rounded-[14px] border border-panel-border bg-panel-elevated/30 px-3 py-2.5">
					<span className="truncate text-[11px] font-medium text-panel-text-muted">
						{t("usersTable.usageModal.topNode")}
					</span>
					<span className="truncate text-start text-sm font-semibold text-panel-text">
						{trendStats.topNode ? (
							<AppleEmojiText>{trendStats.topNode.nodeName}</AppleEmojiText>
						) : (
							"—"
						)}
					</span>
					<span
						dir="ltr"
						className="truncate text-start text-[11px] text-panel-text-muted rb-tabular tabular-nums [unicode-bidi:isolate]"
					>
						{trendStats.topNode
							? `${formatBytes(trendStats.topNode.bytes, 2)} (${Math.round(trendStats.topNode.percent * 10) / 10}%)`
							: "—"}
					</span>
				</div>
			</div>

			<div
				role="tablist"
				aria-label={t("usersTable.usageHistory")}
				className="grid grid-cols-3 gap-1 rounded-[12px] border border-panel-border bg-panel-elevated/50 p-1"
			>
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
								"flex min-h-9 min-w-0 cursor-pointer touch-manipulation items-center justify-center gap-1 rounded-[9px] px-1.5 text-[11px] font-medium transition-[background-color,color,box-shadow] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] select-none active:scale-[0.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-panel-accent sm:gap-1.5 sm:px-2 sm:text-xs max-md:min-h-11",
								selected
									? "bg-panel-surface text-panel-text shadow-xs"
									: "text-panel-text-secondary min-[769px]:hover:text-panel-text",
							)}
						>
							<Icon aria-hidden="true" className="size-3.5 shrink-0" />
							<span className="truncate">{item.label}</span>
							{item.badge !== null ? (
								<span
									dir="ltr"
									className={cn(
										"inline-flex min-w-4 shrink-0 items-center justify-center rounded-full px-1 py-0.5 text-[10px] font-semibold leading-none rb-tabular tabular-nums sm:px-1.5 [unicode-bidi:isolate]",
										selected
											? "bg-panel-accent/15 text-panel-accent"
											: "bg-panel-elevated text-panel-text-muted",
									)}
								>
									{item.badge}
								</span>
							) : null}
						</button>
					);
				})}
			</div>

			<div
				role="tabpanel"
				id={`usage-panel-${activeTab}`}
				aria-labelledby={`usage-tab-${activeTab}`}
				className="min-w-0"
			>
				{loading ? (
					<div className="flex flex-col gap-3 py-1">
						<Skeleton className="h-[235px] w-full rounded-[14px]" />
						<Skeleton className="h-14 w-full rounded-[14px]" />
						<Skeleton className="h-14 w-full rounded-[14px]" />
					</div>
				) : activeTab === "overview" ? (
					<div className="flex flex-col gap-3.5">
						<div className="flex flex-col gap-2.5 rounded-[14px] border border-panel-border bg-panel-elevated/25 p-3.5">
							<div className="flex flex-wrap items-center justify-between gap-2">
								<span className="text-xs font-semibold text-panel-text">
									{granularity === "hour"
										? t("usersTable.usageModal.hourlyTrend")
										: t("usersTable.usageModal.dailyTrend")}
								</span>
								<div className="inline-flex items-center gap-0.5 rounded-[9px] border border-panel-border bg-panel-surface p-0.5">
									<button
										type="button"
										aria-pressed={chartType === "area"}
										onClick={() => onChartTypeChange("area")}
										className={cn(
											"inline-flex h-7 cursor-pointer items-center gap-1 rounded-[7px] px-2 text-[11px] font-medium transition-colors max-md:min-h-9",
											chartType === "area"
												? "bg-panel-accent/15 text-panel-accent"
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
											"inline-flex h-7 cursor-pointer items-center gap-1 rounded-[7px] px-2 text-[11px] font-medium transition-colors max-md:min-h-9",
											chartType === "bar"
												? "bg-panel-accent/15 text-panel-accent"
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
									<ReactApexChart
										key={chartType}
										options={trendChart.options}
										series={trendChart.series}
										type={chartType}
										height={205}
									/>
								</div>
							) : (
								<div className="flex flex-col items-center justify-center gap-2 rounded-[10px] bg-panel-elevated/35 px-4 py-8 text-center">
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
							<div className="flex flex-col gap-2">
								<div className="flex items-center justify-between gap-2 px-0.5">
									<span className="text-xs font-semibold text-panel-text">
										{t("usersTable.usageModal.nodeBreakdown")}
									</span>
									{usageNodes.length > 4 ? (
										<button
											type="button"
											onClick={() => setActiveTab("nodes")}
											className="cursor-pointer text-xs font-medium text-panel-accent min-[769px]:hover:underline"
										>
											{t("usersTable.usageModal.viewAllNodes", {
												count: usageNodes.length,
											})}
										</button>
									) : null}
								</div>
								{renderNodeList(usageNodes, 4)}
							</div>
						) : !hasAnyChartData ? (
							<div className="flex flex-col items-center justify-center gap-2 rounded-[14px] border border-panel-border bg-panel-elevated/25 px-4 py-7 text-center">
								<div className="flex size-10 items-center justify-center rounded-[12px] bg-panel-elevated text-panel-text-muted">
									<ChartPie aria-hidden="true" className="size-5" />
								</div>
								<p className="text-sm font-medium text-panel-text-secondary">
									{t("noData")}
								</p>
							</div>
						) : null}
					</div>
				) : activeTab === "nodes" ? (
					usageNodes.length === 0 && idleNodes.length === 0 ? (
						<div className="flex flex-col items-center justify-center gap-2 rounded-[14px] border border-panel-border bg-panel-elevated/25 px-4 py-10 text-center">
							<div className="flex size-10 items-center justify-center rounded-[12px] bg-panel-elevated text-panel-text-muted">
								<ChartPie aria-hidden="true" className="size-5" />
							</div>
							<p className="text-sm font-medium text-panel-text-secondary">
								{t("noData")}
							</p>
						</div>
					) : (
						<div className="flex flex-col gap-3.5">
							{usageNodes.length > 0 ? (
								<>
									<div className="mx-auto w-full max-w-[220px]">
										<ReactApexChart
											options={usage.options}
											series={usage.series}
											type="donut"
											height={196}
										/>
									</div>
									{renderNodeList(usageNodes)}
								</>
							) : (
								<div className="rounded-[14px] border border-panel-border bg-panel-elevated/25 px-4 py-6 text-center text-xs font-medium text-panel-text-secondary">
									{t("noData")}
								</div>
							)}

							{idleNodes.length > 0 ? (
								<div className="flex flex-col gap-2">
									<Button
										type="button"
										variant="ghost"
										size="sm"
										onClick={() => setShowIdleNodes((prev) => !prev)}
										className="h-8 w-fit gap-1.5 rounded-[10px] px-2.5 text-xs font-medium text-panel-text-secondary min-[769px]:hover:bg-panel-elevated min-[769px]:hover:text-panel-text max-md:min-h-11"
									>
										<span>
											{t("usersTable.usageModal.idleNodes", {
												count: idleNodes.length,
											})}
										</span>
										<ChevronDown
											aria-hidden="true"
											className={cn(
												"size-3.5 transition-transform duration-150",
												showIdleNodes && "rotate-180",
											)}
										/>
									</Button>
									{showIdleNodes ? (
										<div className="grid grid-cols-1 gap-1.5 sm:grid-cols-2">
											{idleNodes.map((node) => (
												<div
													key={`idle-${node.nodeId ?? "master"}-${node.nodeName}`}
													className="flex items-center justify-between gap-2 rounded-[10px] border border-panel-border/70 bg-panel-elevated/20 px-3 py-2 text-xs"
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
									) : null}
								</div>
							) : null}
						</div>
					)
				) : (
					<div className="flex flex-col gap-3">
						<div className="grid grid-cols-2 gap-2">
							<div className="flex flex-col gap-0.5 rounded-[14px] border border-panel-border bg-panel-elevated/30 px-3.5 py-2.5">
								<span className="text-[11px] font-medium text-panel-text-muted">
									{t("usersTable.usageModal.resetCountLabel")}
								</span>
								<span
									dir="ltr"
									className="text-sm font-semibold text-panel-text rb-tabular tabular-nums [unicode-bidi:isolate]"
								>
									{resetLogs.length}
								</span>
							</div>
							<div className="flex flex-col gap-0.5 rounded-[14px] border border-panel-border bg-panel-elevated/30 px-3.5 py-2.5">
								<span className="text-[11px] font-medium text-panel-text-muted">
									{t("usersTable.usageModal.archivedResetTotal")}
								</span>
								<span
									dir="ltr"
									className="text-sm font-semibold text-panel-text rb-tabular tabular-nums [unicode-bidi:isolate]"
								>
									{formatBytes(totalArchivedResetBytes, 2)}
								</span>
							</div>
						</div>

						{resetLogs.length === 0 ? (
							<div className="flex flex-col items-center justify-center gap-2 rounded-[14px] border border-panel-border bg-panel-elevated/25 px-4 py-10 text-center">
								<div className="flex size-10 items-center justify-center rounded-[12px] bg-panel-elevated text-panel-text-muted">
									<RotateCcw aria-hidden="true" className="size-5" />
								</div>
								<p className="text-sm font-medium text-panel-text-secondary">
									{t("usersTable.usageModal.noResets")}
								</p>
							</div>
						) : (
							<div className="divide-y divide-panel-border/60 rounded-[14px] border border-panel-border bg-panel-elevated/25">
								{resetLogs.map((entry, idx) => {
									const relativeText =
										entry.resetAtUnix !== null
											? formatRelativeTimeParts(
													buildRelativeTimeParts(entry.resetAtUnix, nowUnix),
													{ compact: true },
												)
											: "";
									const widthPercent =
										maxResetBytes > 0
											? Math.max(
													(entry.usedTrafficAtReset / maxResetBytes) * 100,
													entry.usedTrafficAtReset > 0 ? 4 : 0,
												)
											: 0;
									return (
										<div
											key={entry.id}
											className="flex flex-col gap-1.5 px-3.5 py-2.5"
										>
											<div className="flex flex-wrap items-center justify-between gap-2">
												<div className="flex min-w-0 items-center gap-2">
													<span
														dir="ltr"
														className="inline-flex shrink-0 items-center rounded-[7px] bg-panel-elevated px-1.5 py-0.5 text-[11px] font-semibold text-panel-text-secondary rb-tabular tabular-nums [unicode-bidi:isolate]"
													>
														#{resetLogs.length - idx}
													</span>
													<span
														dir="ltr"
														className="truncate text-xs font-medium text-panel-text rb-tabular tabular-nums [unicode-bidi:isolate]"
													>
														{formatResetTimestamp(
															entry,
															t("usersTable.usageModal.unknownResetTime"),
														)}
													</span>
													{relativeText ? (
														<span className="text-[11px] text-panel-text-muted">
															(
															<span
																dir="ltr"
																className="inline-block rb-tabular tabular-nums [unicode-bidi:isolate]"
															>
																{relativeText}
															</span>{" "}
															{t("usersTable.usageModal.ago")})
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
											<div className="h-1 w-full overflow-hidden rounded-full bg-panel-elevated">
												<div
													className="h-full rounded-full bg-panel-accent/75 transition-[width] duration-300 ease-[cubic-bezier(0.23,1,0.32,1)]"
													style={{ width: `${widthPercent}%` }}
												/>
											</div>
										</div>
									);
								})}
							</div>
						)}
					</div>
				)}
			</div>
		</div>
	);
};
