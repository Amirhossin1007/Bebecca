import type { ApexOptions } from "apexcharts";
import { AppleEmojiText } from "components/common/AppleEmojiText";
import { UsageFilter } from "components/UsageFilter";
import { Skeleton } from "components/ui/skeleton";
import type { FilterUsageType } from "contexts/DashboardContext";
import { ChartPie } from "lucide-react";
import type { FC } from "react";
import ReactApexChart from "react-apexcharts";
import { useTranslation } from "react-i18next";
import { formatBytes } from "utils/formatByte";
import type { UserUsageNodeRow } from "./useUserDialogUsage";

type UserUsageTabProps = {
	usageFilter: string;
	usage: {
		options: ApexOptions;
		series: number[];
	};
	usageNodes: UserUsageNodeRow[];
	totalUsageBytes: number;
	loading: boolean;
	onFilterChange: (filter: string, query: FilterUsageType) => void;
};

export const UserUsageTab: FC<UserUsageTabProps> = ({
	usageFilter,
	usage,
	usageNodes,
	totalUsageBytes,
	loading,
	onFilterChange,
}) => {
	const { t } = useTranslation();

	return (
		<div className="flex flex-col gap-4">
			<div className="flex flex-wrap items-center justify-between gap-3">
				<div className="flex min-w-0 flex-col gap-0.5">
					<span className="text-[11px] font-medium text-panel-text-muted">
						{t("userDialog.total").replace(/:\s*$/, "")}
					</span>
					<span
						dir="ltr"
						className="text-lg font-semibold leading-none tracking-[-0.02em] text-panel-text rb-tabular tabular-nums [unicode-bidi:isolate]"
					>
						{formatBytes(totalUsageBytes, 2)}
					</span>
				</div>
				<UsageFilter defaultValue={usageFilter} onChange={onFilterChange} />
			</div>

			{loading ? (
				<div className="flex flex-col items-center gap-4 py-4">
					<Skeleton className="size-44 rounded-full" />
					<div className="flex w-full flex-col gap-2">
						<Skeleton className="h-10 w-full rounded-[12px]" />
						<Skeleton className="h-10 w-full rounded-[12px]" />
					</div>
				</div>
			) : usageNodes.length === 0 ? (
				<div className="flex flex-col items-center justify-center gap-2 rounded-[14px] border border-panel-border bg-panel-elevated/25 px-4 py-10 text-center">
					<div className="flex size-10 items-center justify-center rounded-[12px] bg-panel-elevated text-panel-text-muted">
						<ChartPie aria-hidden="true" className="size-5" />
					</div>
					<p className="text-sm font-medium text-panel-text-secondary">
						{t("noData")}
					</p>
				</div>
			) : (
				<>
					<div className="mx-auto w-full max-w-[240px]">
						<ReactApexChart
							options={usage.options}
							series={usage.series}
							type="donut"
							height={220}
						/>
					</div>

					<div className="divide-y divide-panel-border/60 rounded-[14px] border border-panel-border bg-panel-elevated/25">
						{usageNodes.map((node) => (
							<div
								key={node.nodeName}
								className="flex flex-col gap-1.5 px-3.5 py-2.5"
							>
								<div className="flex items-center justify-between gap-3">
									<span className="inline-flex min-w-0 items-center gap-2">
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
								<div className="h-1 w-full overflow-hidden rounded-full bg-panel-elevated">
									<div
										className="h-full rounded-full transition-[width] duration-300 ease-[cubic-bezier(0.23,1,0.32,1)]"
										style={{
											width: `${Math.max(node.percent, 2)}%`,
											backgroundColor: node.color,
										}}
									/>
								</div>
							</div>
						))}
					</div>
				</>
			)}
		</div>
	);
};
