import type { ApexOptions } from "apexcharts";
import { AppleEmojiText } from "components/common/AppleEmojiText";
import { UsageFilter } from "components/UsageFilter";
import { Skeleton } from "components/ui/skeleton";
import { LocalizedBytesText } from "components/users/LocalizedNumber";
import {
	getUsageTone,
	USAGE_TONE_BAR_CLASSES,
} from "components/users/userColors";
import type { FilterUsageType } from "contexts/DashboardContext";
import { cn } from "lib/cn";
import { useColorMode } from "lib/color-mode";
import { Activity, BarChart2, History, RotateCcw, Server } from "lucide-react";
import { type FC, lazy, Suspense, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import type { UserListItem } from "types/User";
import {
	formatLocalizedDateTime,
	formatLocalizedNumber,
	formatLocalizedPercent,
	isPersianLanguage,
} from "utils/userFormatting";
import type {
	UserUsageChartType,
	UserUsageNodeRow,
	UserUsageResetLog,
	UserUsageTimeseriesPoint,
} from "./useUserDialogUsage";

const ReactApexChart = lazy(() => import("react-apexcharts"));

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
	trendChart,
	timeseries,
	trendStats,
	usageNodes,
	resetLogs,
	totalUsageBytes,
	loading,
	onFilterChange,
}) => {
	const { t, i18n } = useTranslation();
	const { colorMode } = useColorMode();
	const lang = i18n.resolvedLanguage || i18n.language || "en";
	const isFa = isPersianLanguage(lang);
	const countNumClass = isFa
		? "[font-variant-numeric:normal] [font-feature-settings:normal]"
		: "rb-tabular tabular-nums";
	const [activeTab, setActiveTab] = useState<UsageSectionTab>("overview");

	const quota = useMemo(() => {
		if (!user) return null;
		const used = Math.max(0, user.used_traffic ?? 0);
		const limit = user.data_limit;
		const isUnlimited = limit === null || limit === 0;
		const percent = isUnlimited
			? 0
			: Math.min((used / (limit || 1)) * 100, 100);
		const tone = getUsageTone(percent, isUnlimited);
		return {
			used,
			limit,
			isUnlimited,
			percent,
			tone,
			fillRatio:
				used <= 0
					? 0
					: isUnlimited
						? 1
						: Math.min(Math.max(percent, 2), 100) / 100,
		};
	}, [user]);

	const hasAnyChartData = timeseries.some((item) => item.bytes > 0);
	const unitPerLabel =
		granularity === "hour"
			? t("usersTable.usageModal.perHour")
			: t("usersTable.usageModal.perDay");

	const tabs: Array<{
		id: UsageSectionTab;
		label: string;
		icon: typeof Activity;
		count?: number;
	}> = [
		{
			id: "overview",
			label: t("usersTable.usageModal.tabs.overview"),
			icon: Activity,
		},
		{
			id: "nodes",
			label: t("usersTable.usageModal.tabs.nodes"),
			icon: Server,
			count: usageNodes.length,
		},
		{
			id: "resets",
			label: t("usersTable.usageModal.tabs.resets"),
			icon: History,
			count: resetLogs.length,
		},
	];

	return (
		<div className="flex flex-col gap-4">
			<div className="flex flex-col gap-2.5">
				<div className="grid w-full grid-cols-3 gap-1 rounded-[12px] border border-panel-border/75 bg-panel-elevated/45 p-1">
					{tabs.map((tab) => {
						const Icon = tab.icon;
						const active = activeTab === tab.id;
						return (
							<button
								key={tab.id}
								type="button"
								onClick={() => setActiveTab(tab.id)}
								className={cn(
									"inline-flex h-8 w-full min-w-0 cursor-pointer items-center justify-center gap-1.5 rounded-[9px] px-2 text-xs font-semibold transition-[background-color,color] duration-150 max-md:min-h-10",
									active
										? "bg-panel-accent text-white"
										: "text-panel-text-secondary min-[769px]:hover:text-panel-text",
								)}
							>
								<Icon aria-hidden="true" className="size-3.5 shrink-0" />
								<span className="truncate">{tab.label}</span>
								{tab.count !== undefined && tab.count > 0 ? (
									<span
										className={cn(
											"shrink-0 rounded-full px-1.5 py-0.5 text-[10px] leading-none",
											active
												? "bg-white/20 text-white"
												: "bg-panel-surface text-panel-text-muted",
											countNumClass,
										)}
									>
										{formatLocalizedNumber(tab.count, lang, {
											useGrouping: false,
										})}
									</span>
								) : null}
							</button>
						);
					})}
				</div>

				<UsageFilter
					defaultValue={usageFilter}
					onChange={onFilterChange}
					className="w-full"
					pickerClassName="w-full justify-between md:justify-between"
				/>
			</div>

			<div className="grid grid-cols-2 gap-3 border-y border-panel-border/60 py-3 sm:grid-cols-3">
				<div className="flex flex-col gap-0.5">
					<span className="text-[11px] text-panel-text-muted">
						{t("usersTable.usageModal.rangeUsage")}
					</span>
					<span className="text-sm font-bold text-panel-text">
						<LocalizedBytesText
							bytes={totalUsageBytes}
							decimals={2}
							lang={lang}
						/>
					</span>
				</div>
				<div className="flex flex-col gap-0.5">
					<span className="text-[11px] text-panel-text-muted">
						{unitPerLabel}
					</span>
					<span className="text-sm font-bold text-panel-text">
						<LocalizedBytesText
							bytes={trendStats.averageBytes}
							decimals={2}
							lang={lang}
						/>
					</span>
				</div>
				{quota ? (
					<div className="col-span-2 flex flex-col gap-1 sm:col-span-1">
						<div className="flex items-center justify-between text-[11px] text-panel-text-muted">
							<span>{t("usersTable.usedVolume")}</span>
							{!quota.isUnlimited ? (
								<span className={countNumClass}>
									{formatLocalizedPercent(quota.percent, lang)}
								</span>
							) : null}
						</div>
						<div className="h-1.5 w-full overflow-hidden rounded-full bg-panel-elevated">
							<div
								style={{ transform: `scaleX(${quota.fillRatio})` }}
								className={cn(
									"h-full w-full origin-left rounded-full transition-transform duration-200 rtl:origin-right",
									USAGE_TONE_BAR_CLASSES[quota.tone],
								)}
							/>
						</div>
					</div>
				) : null}
			</div>

			{activeTab === "overview" ? (
				<div className="flex flex-col gap-3">
					<div className="flex items-center justify-between gap-2">
						<span className="text-xs font-semibold text-panel-text-secondary">
							{granularity === "hour"
								? t("usersTable.usageModal.hourlyTrend")
								: t("usersTable.usageModal.dailyTrend")}
						</span>
						<div className="flex items-center gap-1 rounded-[9px] bg-panel-elevated/55 p-0.5">
							{(["bar", "area"] as const).map((type) => (
								<button
									key={type}
									type="button"
									onClick={() => onChartTypeChange(type)}
									className={cn(
										"inline-flex h-7 cursor-pointer items-center gap-1 rounded-[7px] px-2 text-[11px] font-medium max-md:min-h-9",
										chartType === type
											? "bg-panel-surface text-panel-text shadow-2xs"
											: "text-panel-text-muted",
									)}
								>
									<BarChart2 aria-hidden="true" className="size-3" />
									<span>
										{type === "bar"
											? t("usersTable.usageModal.chartBar")
											: t("usersTable.usageModal.chartArea")}
									</span>
								</button>
							))}
						</div>
					</div>

					{loading && !hasAnyChartData ? (
						<Skeleton className="h-[220px] w-full rounded-[14px]" />
					) : !hasAnyChartData ? (
						<p className="py-12 text-center text-sm text-panel-text-muted">
							{t("noData")}
						</p>
					) : (
						<div className="pt-1">
							<Suspense
								fallback={
									<Skeleton className="h-[228px] w-full rounded-[12px]" />
								}
							>
								<ReactApexChart
									key={`${chartType}-${colorMode}`}
									type={chartType}
									height={228}
									options={trendChart.options}
									series={trendChart.series}
								/>
							</Suspense>
						</div>
					)}
				</div>
			) : activeTab === "nodes" ? (
				usageNodes.length === 0 ? (
					<p className="py-10 text-center text-sm text-panel-text-muted">
						{t("noData")}
					</p>
				) : (
					<div className="divide-y divide-panel-border/45 border-y border-panel-border/60">
						{usageNodes.map((node) => {
							const share =
								totalUsageBytes > 0
									? Math.min((node.bytes / totalUsageBytes) * 100, 100)
									: 0;
							return (
								<div
									key={node.nodeId ?? node.nodeName}
									className="flex flex-col gap-1.5 py-2.5"
								>
									<div className="flex items-center justify-between gap-2 text-xs">
										<span className="min-w-0 truncate font-medium text-panel-text">
											<AppleEmojiText>{node.nodeName}</AppleEmojiText>
										</span>
										<div className="flex shrink-0 items-center gap-2">
											<span
												className={cn(
													"text-[11px] text-panel-text-muted",
													countNumClass,
												)}
											>
												{formatLocalizedPercent(share, lang)}
											</span>
											<span className="font-semibold text-panel-text">
												<LocalizedBytesText
													bytes={node.bytes}
													decimals={2}
													lang={lang}
												/>
											</span>
										</div>
									</div>
									<div className="h-1.5 w-full overflow-hidden rounded-full bg-panel-elevated">
										<div
											style={{
												transform: `scaleX(${Math.max(share / 100, 0.02)})`,
											}}
											className="h-full w-full origin-left rounded-full bg-panel-accent rtl:origin-right"
										/>
									</div>
								</div>
							);
						})}
					</div>
				)
			) : resetLogs.length === 0 ? (
				<p className="py-10 text-center text-sm text-panel-text-muted">
					{t("usersTable.usageModal.noResets")}
				</p>
			) : (
				<div className="divide-y divide-panel-border/45 border-y border-panel-border/60">
					{resetLogs.map((log, index) => (
						<div
							key={log.id}
							className="flex items-center justify-between gap-3 py-2.5"
						>
							<div className="flex min-w-0 items-center gap-2.5">
								<span
									className={cn(
										"inline-flex shrink-0 items-center gap-1 rounded-full bg-panel-elevated px-2 py-0.5 text-[11px] font-medium text-panel-text-muted",
										countNumClass,
									)}
								>
									<RotateCcw aria-hidden="true" className="size-3" />
									{formatLocalizedNumber(resetLogs.length - index, lang, {
										useGrouping: false,
									})}
								</span>
								<span
									dir={isFa ? "rtl" : "ltr"}
									className={cn(
										"truncate text-xs text-panel-text-secondary [unicode-bidi:isolate]",
										countNumClass,
									)}
								>
									{formatResetTimestamp(
										log,
										lang,
										t("usersTable.usageModal.unknownResetTime"),
									)}
								</span>
							</div>
							<span className="shrink-0 text-xs font-semibold text-panel-text">
								<LocalizedBytesText
									bytes={log.usedTrafficAtReset}
									decimals={2}
									lang={lang}
								/>
							</span>
						</div>
					))}
				</div>
			)}
		</div>
	);
};
