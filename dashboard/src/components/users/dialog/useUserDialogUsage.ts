import type { ApexOptions } from "apexcharts";
import { createUsageConfig } from "components/UsageFilter";
import { type FilterUsageType, useDashboard } from "contexts/DashboardContext";
import dayjs from "dayjs";
import utc from "dayjs/plugin/utc";
import { useColorMode } from "lib/color-mode";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import type { UserListItem } from "types/User";
import { generateDistinctColors } from "utils/color";
import { parseServerTimeToUnix } from "utils/dateFormatter";
import { formatBytes } from "utils/formatByte";
import { formatLocalizedChartDate } from "utils/userFormatting";

dayjs.extend(utc);

type UsageNodeSlice = {
	nodeId: number | null;
	nodeName: string;
	bytes: number;
};

export type UserUsageNodeRow = UsageNodeSlice & {
	color: string;
	percent: number;
};

export type UserUsageTimeseriesPoint = {
	timestamp: string;
	date: string;
	label: string;
	axisLabel: string;
	bytes: number;
};

export type UserUsageResetLog = {
	id: number;
	usedTrafficAtReset: number;
	resetAt: string;
	resetAtUnix: number | null;
};

export type UserUsageChartType = "area" | "bar";

type RawUsageNode = {
	node_id?: number | null;
	node_name?: string;
	used_traffic?: number;
};

type RawTimeseriesPoint = {
	timestamp?: string;
	date?: string;
	used_traffic?: number;
};

type RawResetLog = {
	id?: number;
	used_traffic_at_reset?: number;
	reset_at?: string;
};

type UserUsageApiResponse = {
	username?: string;
	granularity?: string;
	range_total?: number;
	usages?: RawUsageNode[] | Record<string, RawUsageNode>;
	timeseries?: RawTimeseriesPoint[];
	reset_logs?: RawResetLog[];
};

const readCssToken = (name: string, fallback: string) => {
	if (typeof document === "undefined") return fallback;
	const value = getComputedStyle(document.documentElement)
		.getPropertyValue(name)
		.trim();
	return value || fallback;
};

const formatBucketLabel = (
	timestamp: string,
	date: string,
	granularity: "day" | "hour",
	lang: string,
) => {
	const raw = timestamp || date;
	if (!raw) return "";
	return formatLocalizedChartDate(raw, granularity, lang, false);
};

const formatBucketAxisLabel = (
	timestamp: string,
	date: string,
	granularity: "day" | "hour",
	lang: string,
) => {
	const raw = timestamp || date;
	if (!raw) return "";
	return formatLocalizedChartDate(raw, granularity, lang, true);
};

const parseNodeEntries = (
	usages?: RawUsageNode[] | Record<string, RawUsageNode>,
): UsageNodeSlice[] => {
	if (!usages) return [];
	const items: UsageNodeSlice[] = [];
	if (Array.isArray(usages)) {
		for (const row of usages) {
			const nodeId = typeof row?.node_id === "number" ? row.node_id : null;
			const nodeName =
				row?.node_name || (nodeId === null ? "Master" : `#${nodeId}`);
			items.push({
				nodeId,
				nodeName,
				bytes: Math.max(0, Number(row?.used_traffic ?? 0)),
			});
		}
	} else {
		for (const key of Object.keys(usages)) {
			const row = usages[key];
			const parsedId = Number(key);
			const nodeId =
				typeof row?.node_id === "number"
					? row.node_id
					: Number.isFinite(parsedId)
						? parsedId
						: null;
			items.push({
				nodeId,
				nodeName: row?.node_name || key,
				bytes: Math.max(0, Number(row?.used_traffic ?? 0)),
			});
		}
	}
	items.sort((a, b) => {
		if (b.bytes !== a.bytes) return b.bytes - a.bytes;
		return a.nodeName.localeCompare(b.nodeName);
	});
	return items;
};

const buildTrendChartOptions = (
	colorMode: "light" | "dark",
	chartType: UserUsageChartType,
	points: UserUsageTimeseriesPoint[],
	isCompactViewport: boolean,
): ApexOptions => {
	const isDark = colorMode === "dark";
	const axisColor = readCssToken(
		"--rb-panel-text-muted",
		isDark ? "#a1a1aa" : "#64748b",
	);
	const gridColor = readCssToken(
		"--rb-panel-border",
		isDark ? "rgba(255,255,255,0.08)" : "rgba(15,23,42,0.08)",
	);
	const accentColor = readCssToken(
		"--rb-panel-accent",
		isDark ? "#60a5fa" : "#2563eb",
	);
	const surfaceColor = readCssToken(
		"--rb-panel-surface",
		isDark ? "#242424" : "#ffffff",
	);
	const categories = points.map((item) => item.axisLabel);
	const maxTicks = isCompactViewport ? 4 : 6;
	const tickAmount =
		categories.length <= maxTicks
			? undefined
			: Math.min(categories.length, maxTicks);

	return {
		chart: {
			type: chartType,
			toolbar: { show: false },
			zoom: { enabled: false },
			fontFamily: "inherit",
			animations: { enabled: false },
		},
		colors: [accentColor],
		dataLabels: { enabled: false },
		markers: {
			size: 0,
			strokeWidth: 2,
			strokeColors: surfaceColor,
			hover: { size: 5, sizeOffset: 1 },
		},
		stroke:
			chartType === "area"
				? { curve: "smooth", width: 2 }
				: { show: false, width: 0 },
		fill:
			chartType === "area"
				? {
						type: "gradient",
						gradient: {
							shadeIntensity: 1,
							opacityFrom: isDark ? 0.28 : 0.18,
							opacityTo: 0.01,
							stops: [0, 92, 100],
						},
					}
				: { type: "solid", opacity: 0.92 },
		plotOptions: {
			bar: {
				borderRadius: 6,
				borderRadiusApplication: "end",
				columnWidth: categories.length > 20 ? "62%" : "48%",
			},
		},
		grid: {
			borderColor: gridColor,
			strokeDashArray: 3,
			padding: { left: 6, right: 6, top: 4, bottom: 0 },
		},
		xaxis: {
			categories,
			tickAmount,
			axisBorder: { show: false },
			axisTicks: { show: false },
			labels: {
				rotate: 0,
				trim: false,
				hideOverlappingLabels: true,
				style: {
					colors: axisColor,
					fontSize: isCompactViewport ? "10px" : "11px",
				},
			},
		},
		yaxis: {
			min: 0,
			tickAmount: 4,
			labels: {
				formatter: (value: number) => formatBytes(Number(value) || 0, 1),
				style: {
					colors: [axisColor],
					fontSize: isCompactViewport ? "10px" : "11px",
				},
			},
		},
		tooltip: {
			theme: isDark ? "dark" : "light",
			x: {
				show: true,
				formatter: (value: number, context?: { dataPointIndex?: number }) => {
					const idx = context?.dataPointIndex;
					if (typeof idx === "number" && points[idx]) {
						return points[idx].label;
					}
					return String(value ?? "");
				},
			},
			y: {
				formatter: (value: number) => formatBytes(Number(value) || 0, 2),
				title: { formatter: () => "" },
			},
		},
	};
};

export const useUserUsageHistory = (user: UserListItem | null) => {
	const { t, i18n } = useTranslation();
	const lang = i18n.resolvedLanguage || i18n.language || "en";
	const { colorMode } = useColorMode();
	const fetchUserUsage = useDashboard((state) => state.fetchUserUsage);
	const [isCompactViewport, setIsCompactViewport] = useState(() =>
		typeof window !== "undefined" ? window.innerWidth < 640 : false,
	);

	useEffect(() => {
		if (typeof window === "undefined" || !window.matchMedia) return;
		const media = window.matchMedia("(max-width: 639px)");
		const sync = () => setIsCompactViewport(media.matches);
		sync();
		media.addEventListener("change", sync);
		return () => media.removeEventListener("change", sync);
	}, []);

	const [usageFilter, setUsageFilter] = useState("1m");
	const [chartType, setChartType] = useState<UserUsageChartType>("area");
	const [usageLoading, setUsageLoading] = useState(false);
	const [allNodeSlices, setAllNodeSlices] = useState<UsageNodeSlice[]>([]);
	const [timeseries, setTimeseries] = useState<UserUsageTimeseriesPoint[]>([]);
	const [resetLogs, setResetLogs] = useState<UserUsageResetLog[]>([]);
	const [granularity, setGranularity] = useState<"day" | "hour">("day");
	const [rangeTotalOverride, setRangeTotalOverride] = useState<number | null>(
		null,
	);
	const lastQueryRef = useRef<FilterUsageType>({
		start: dayjs()
			.endOf("day")
			.subtract(1, "month")
			.add(1, "day")
			.startOf("day")
			.utc()
			.format("YYYY-MM-DDTHH:mm:ss"),
		end: dayjs().endOf("day").utc().format("YYYY-MM-DDTHH:mm:ss"),
		granularity: "day",
	});
	const usageFetchSequence = useRef(0);

	const fetchUsageWithFilter = useCallback(
		(query: FilterUsageType, targetUser: UserListItem | null = user) => {
			if (!targetUser) return;
			const resolvedQuery: FilterUsageType = {
				...query,
				granularity:
					query.granularity ??
					(query.start &&
					query.end &&
					dayjs(query.end).diff(dayjs(query.start), "hour") <= 48
						? "hour"
						: "day"),
			};
			lastQueryRef.current = resolvedQuery;
			const requestId = ++usageFetchSequence.current;
			setUsageLoading(true);
			fetchUserUsage(targetUser, resolvedQuery)
				.then((raw) => {
					if (requestId !== usageFetchSequence.current) return;
					const data = raw as unknown as UserUsageApiResponse | undefined;
					const nextGranularity: "day" | "hour" =
						data?.granularity === "hour"
							? "hour"
							: resolvedQuery.granularity === "hour"
								? "hour"
								: "day";
					setGranularity(nextGranularity);

					const nextNodes = parseNodeEntries(data?.usages);
					setAllNodeSlices(nextNodes);

					const rawRangeTotal = data?.range_total;
					setRangeTotalOverride(
						typeof rawRangeTotal === "number" && Number.isFinite(rawRangeTotal)
							? rawRangeTotal
							: null,
					);

					const nextSeries: UserUsageTimeseriesPoint[] = Array.isArray(
						data?.timeseries,
					)
						? data.timeseries.map((item) => {
								const ts = String(item?.timestamp ?? "");
								const date = String(item?.date ?? "");
								return {
									timestamp: ts,
									date,
									label: formatBucketLabel(ts, date, nextGranularity, lang),
									axisLabel: formatBucketAxisLabel(
										ts,
										date,
										nextGranularity,
										lang,
									),
									bytes: Math.max(0, Number(item?.used_traffic ?? 0)),
								};
							})
						: [];
					setTimeseries(nextSeries);

					const nextResets: UserUsageResetLog[] = Array.isArray(
						data?.reset_logs,
					)
						? data.reset_logs.map((entry, idx) => {
								const resetAt = String(entry?.reset_at ?? "");
								return {
									id:
										typeof entry?.id === "number" && entry.id > 0
											? entry.id
											: idx + 1,
									usedTrafficAtReset: Math.max(
										0,
										Number(entry?.used_traffic_at_reset ?? 0),
									),
									resetAt,
									resetAtUnix: parseServerTimeToUnix(resetAt),
								};
							})
						: [];
					setResetLogs(nextResets);
				})
				.catch(() => {
					if (requestId === usageFetchSequence.current) {
						setAllNodeSlices([]);
						setTimeseries([]);
						setResetLogs([]);
						setRangeTotalOverride(null);
					}
				})
				.finally(() => {
					if (requestId === usageFetchSequence.current) {
						setUsageLoading(false);
					}
				});
		},
		[fetchUserUsage, lang, user],
	);

	useEffect(() => {
		if (!user) {
			usageFetchSequence.current += 1;
			setAllNodeSlices([]);
			setTimeseries([]);
			setResetLogs([]);
			setRangeTotalOverride(null);
			setUsageLoading(false);
			return;
		}
		setUsageFilter("1m");
		fetchUsageWithFilter(
			{
				start: dayjs()
					.endOf("day")
					.subtract(1, "month")
					.add(1, "day")
					.startOf("day")
					.utc()
					.format("YYYY-MM-DDTHH:mm:ss"),
				end: dayjs().endOf("day").utc().format("YYYY-MM-DDTHH:mm:ss"),
				granularity: "day",
			},
			user,
		);
	}, [fetchUsageWithFilter, user]);

	const activeSlices = useMemo(
		() => allNodeSlices.filter((item) => item.bytes > 0),
		[allNodeSlices],
	);

	const idleSlices = useMemo(
		() => allNodeSlices.filter((item) => item.bytes === 0),
		[allNodeSlices],
	);

	const totalUsageBytes = useMemo(() => {
		const sliceSum = activeSlices.reduce((sum, item) => sum + item.bytes, 0);
		if (sliceSum > 0) return sliceSum;
		return rangeTotalOverride ?? 0;
	}, [activeSlices, rangeTotalOverride]);

	const usageNodes = useMemo<UserUsageNodeRow[]>(() => {
		if (activeSlices.length === 0) return [];
		const palette = generateDistinctColors(activeSlices.length);
		const total = Math.max(totalUsageBytes, 1);
		return activeSlices.map((item, index) => ({
			...item,
			color: palette[index] ?? "#3b82f6",
			percent: (item.bytes / total) * 100,
		}));
	}, [activeSlices, totalUsageBytes]);

	const idleNodes = useMemo<UserUsageNodeRow[]>(
		() =>
			idleSlices.map((item) => ({
				...item,
				color: "#71717a",
				percent: 0,
			})),
		[idleSlices],
	);

	const usage = useMemo(() => {
		const isDark = colorMode === "dark";
		const mutedColor = readCssToken(
			"--rb-panel-text-muted",
			isDark ? "#a1a1aa" : "#64748b",
		);
		const primaryColor = readCssToken(
			"--rb-panel-text",
			isDark ? "#f5f5f5" : "#0f172a",
		);
		const config = createUsageConfig(
			colorMode,
			t("userDialog.total"),
			activeSlices.map((item) => item.bytes),
			activeSlices.map((item) => item.nodeName),
		);
		const donutOptions: ApexOptions = {
			...config.options,
			title: { text: undefined },
			legend: { show: false },
			dataLabels: { enabled: false },
			states: {
				hover: { filter: { type: "lighten", value: 0.05 } },
				active: { filter: { type: "none" } },
			},
			plotOptions: {
				...config.options.plotOptions,
				pie: {
					...config.options.plotOptions?.pie,
					donut: {
						size: "74%",
						labels: {
							show: true,
							name: {
								show: true,
								fontSize: "11px",
								color: mutedColor,
								offsetY: -4,
							},
							value: {
								show: true,
								fontSize: "14px",
								fontWeight: 700,
								color: primaryColor,
								offsetY: 4,
								formatter: (value: string) =>
									formatBytes(Number(value) || 0, 1),
							},
							total: {
								show: true,
								showAlways: true,
								label: t("userDialog.total").replace(/[:：\s]+$/, ""),
								fontSize: "11px",
								color: mutedColor,
								formatter: () => formatBytes(totalUsageBytes, 1),
							},
						},
					},
				},
			},
			chart: {
				...config.options.chart,
				height: 184,
			},
		};
		return {
			...config,
			options: donutOptions,
		};
	}, [activeSlices, colorMode, t, totalUsageBytes]);

	const trendStats = useMemo(() => {
		const nowMs = Date.now();
		const elapsedBuckets = timeseries.filter((item) => {
			if (!item.timestamp) return true;
			const ms = Date.parse(item.timestamp);
			return Number.isNaN(ms) || ms <= nowMs;
		});
		const basis = elapsedBuckets.length > 0 ? elapsedBuckets : timeseries;
		const seriesSum = timeseries.reduce((sum, item) => sum + item.bytes, 0);
		const averageBytes =
			basis.length > 0
				? (seriesSum > 0 ? seriesSum : totalUsageBytes) / basis.length
				: 0;
		const activeBucketsCount = timeseries.filter(
			(item) => item.bytes > 0,
		).length;

		let peakPoint: UserUsageTimeseriesPoint | null = null;
		for (const item of timeseries) {
			if (item.bytes <= 0) continue;
			if (!peakPoint || item.bytes > peakPoint.bytes) {
				peakPoint = item;
			}
		}

		return {
			averageBytes,
			activeBucketsCount,
			totalBucketsCount: basis.length || timeseries.length,
			peakPoint,
			topNode: usageNodes[0] ?? null,
		};
	}, [timeseries, totalUsageBytes, usageNodes]);

	const trendChart = useMemo(
		() => ({
			options: buildTrendChartOptions(
				colorMode,
				chartType,
				timeseries,
				isCompactViewport,
			),
			series: [
				{
					name: t("userDialog.usage"),
					data: timeseries.map((item) => item.bytes),
				},
			],
		}),
		[chartType, colorMode, isCompactViewport, t, timeseries],
	);

	const refreshUsage = useCallback(() => {
		fetchUsageWithFilter(lastQueryRef.current, user);
	}, [fetchUsageWithFilter, user]);

	return {
		usageFilter,
		setUsageFilter,
		chartType,
		setChartType,
		granularity,
		usage,
		trendChart,
		timeseries,
		trendStats,
		usageNodes,
		idleNodes,
		resetLogs,
		totalUsageBytes,
		usageLoading,
		fetchUsageWithFilter,
		refreshUsage,
	};
};
