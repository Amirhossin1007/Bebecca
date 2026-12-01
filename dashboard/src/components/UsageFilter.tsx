import type { ApexOptions } from "apexcharts";
import {
	DateRangePicker,
	type DateRangeValue,
} from "components/common/DateRangePicker";
import type { FilterUsageType } from "contexts/DashboardContext";
import dayjs, { type ManipulateType } from "dayjs";
import type { ColorMode } from "lib/color-mode";
import { type FC, useEffect, useMemo, useState } from "react";
import { generateDistinctColors } from "utils/color";
import { formatBytes } from "utils/formatByte";

export type UsageFilterProps = {
	onChange: (filter: string, query: FilterUsageType) => void;
	defaultValue: string;
	className?: string;
	pickerClassName?: string;
};

const usagePresets = [
	{ key: "7h", label: "7h", amount: 7, unit: "hour" as const },
	{ key: "1d", label: "1d", amount: 1, unit: "day" as const },
	{ key: "3d", label: "3d", amount: 3, unit: "day" as const },
	{ key: "1w", label: "1w", amount: 1, unit: "week" as const },
	{ key: "1m", label: "1m", amount: 1, unit: "month" as const },
	{ key: "3m", label: "3m", amount: 3, unit: "month" as const },
];

const parseRangeKey = (value: string) => {
	const num = Number(value.substring(0, value.length - 1));
	const unitBySuffix = {
		h: "hour",
		d: "day",
		w: "week",
		m: "month",
		y: "year",
	} as const;
	const unit =
		unitBySuffix[value[value.length - 1] as keyof typeof unitBySuffix];
	return Number.isFinite(num) && unit ? { num, unit } : null;
};

const buildRangeFromKey = (value: string): DateRangeValue => {
	const parsed = parseRangeKey(value);
	const unit = parsed?.unit ?? "month";
	const amount = parsed?.num ?? 1;
	const alignUnit: ManipulateType = unit === "hour" ? "hour" : "day";
	const end = dayjs().utc().endOf(alignUnit);
	const start = end
		.subtract(amount, unit as ManipulateType)
		.add(1, alignUnit)
		.startOf(alignUnit);
	return {
		start: start.toDate(),
		end: end.toDate(),
		presetKey: value,
		key: value,
		unit: unit === "hour" ? "hour" : "day",
	};
};

const toFilterQuery = (value: DateRangeValue): FilterUsageType => {
	const diffHours = dayjs(value.end).diff(dayjs(value.start), "hour");
	const granularity: "day" | "hour" =
		value.unit === "hour" || diffHours <= 48 ? "hour" : "day";
	return {
		start: dayjs(value.start).utc().format("YYYY-MM-DDTHH:mm:ss"),
		end: dayjs(value.end).utc().format("YYYY-MM-DDTHH:mm:ss"),
		granularity,
	};
};

const escapeHtml = (raw: string) =>
	raw
		.replace(/&/g, "&amp;")
		.replace(/</g, "&lt;")
		.replace(/>/g, "&gt;")
		.replace(/"/g, "&quot;")
		.replace(/'/g, "&#39;");

export const UsageFilter: FC<UsageFilterProps> = ({
	onChange,
	defaultValue,
	className,
	pickerClassName,
	...props
}) => {
	const initialRange = useMemo(
		() => buildRangeFromKey(defaultValue || "1m"),
		[defaultValue],
	);
	const [range, setRange] = useState<DateRangeValue>(initialRange);

	useEffect(() => {
		setRange(buildRangeFromKey(defaultValue || "1m"));
	}, [defaultValue]);

	return (
		<div className={className} {...props}>
			<DateRangePicker
				value={range}
				presets={usagePresets}
				defaultPreset={defaultValue || "1m"}
				className={pickerClassName}
				onChange={(nextRange) => {
					setRange(nextRange);
					onChange(
						nextRange.key || nextRange.presetKey || "custom",
						toFilterQuery(nextRange),
					);
				}}
			/>
		</div>
	);
};

export function createUsageConfig(
	colorMode: ColorMode,
	title: string,
	series: number[] = [],
	labels: string[] = [],
) {
	const totalBytes = series.reduce((sum, item) => sum + (Number(item) || 0), 0);
	const totalText = formatBytes(totalBytes);
	const titleText =
		title && !title.endsWith(" ") && !title.endsWith(":")
			? `${title} ${totalText}`
			: `${title}${totalText}`;
	const textColor = colorMode === "dark" ? "#E2E8F0" : "#1E293B";
	const legendColor = colorMode === "dark" ? "#94A3B8" : "#475569";

	return {
		series,
		options: {
			labels,
			chart: {
				width: "100%",
				height: "100%",
				type: "donut",
				fontFamily: "inherit",
				animations: {
					enabled: false,
				},
			},
			plotOptions: {
				pie: {
					donut: {
						size: "68%",
					},
				},
			},
			title: {
				text: titleText,
				align: "center",
				style: {
					fontSize: "13px",
					fontWeight: "600",
					color: textColor,
				},
			},
			legend: {
				position: "bottom",
				fontSize: "12px",
				labels: {
					colors: legendColor,
					useSeriesColors: false,
				},
			},
			stroke: {
				width: 2,
				colors: [colorMode === "dark" ? "#242424" : "#ffffff"],
			},
			dataLabels: {
				enabled: series.length <= 6,
				formatter: (_val: unknown, opts: unknown) => {
					const { seriesIndex, w } = opts as {
						seriesIndex: number;
						w: { config: { series: number[] } };
					};
					return formatBytes(w.config.series[seriesIndex] ?? 0, 1);
				},
			},
			tooltip: {
				custom: (opts: unknown) => {
					const {
						series: rawSeries,
						seriesIndex,
						w,
					} = opts as {
						series: Array<number | number[]>;
						seriesIndex: number;
						w: {
							globals: { colors: string[] };
							config: { labels: string[]; series: number[] };
						};
					};
					const list = Array.isArray(rawSeries)
						? rawSeries
						: (w?.config?.series ?? []);
					const current = Number(list[seriesIndex]) || 0;
					const sum = Math.max(
						list.reduce<number>((acc, item) => acc + (Number(item) || 0), 0),
						1,
					);
					const percent = `${Math.round((current / sum) * 1000) / 10}%`;
					const readable = formatBytes(current, 1);
					const label = escapeHtml(
						String(w?.config?.labels?.[seriesIndex] ?? ""),
					);
					const color = w?.globals?.colors?.[seriesIndex] ?? "#3b82f6";
					return `<div style="background:var(--rb-panel-surface,#242424);color:var(--rb-panel-text,#f8fafc);border:1px solid var(--rb-panel-border,rgba(255,255,255,0.14));border-radius:10px;padding:7px 11px;font-size:12px;box-shadow:0 10px 24px rgba(0,0,0,0.32);display:flex;align-items:center;gap:8px;font-family:inherit;"><span style="width:8px;height:8px;border-radius:999px;background:${color};flex-shrink:0;"></span><span>${label}</span><span dir="ltr" style="font-weight:600;unicode-bidi:isolate;">${readable} (${percent})</span></div>`;
				},
			},
			colors: series.length > 0 ? generateDistinctColors(series.length) : [],
		} as ApexOptions,
	};
}
