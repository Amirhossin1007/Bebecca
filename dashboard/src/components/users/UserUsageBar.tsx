import { cn } from "lib/cn";
import type { FC } from "react";
import { formatBytes } from "utils/formatByte";
import { getUsageTone, usageToneGradients } from "./userColors";

type UserUsageBarProps = {
	used: number;
	total: number | null;
	variant?: "compact" | "detailed" | "stacked";
	lifetimeUsed?: number;
	lifetimeLabel?: string;
	resetLabel?: string;
};

const PERCENT_SLOT_WIDTH = "2.75em";

export const formatUsagePair = (used: number, total: number | null): string => {
	const [usedValue, usedUnit] = formatBytes(used, 2, true);
	if (total === 0 || total === null) return `${usedValue} ${usedUnit}/∞`;

	const [totalValue, totalUnit] = formatBytes(total, 2, true);
	if (usedUnit === totalUnit) return `${usedValue}/${totalValue} ${totalUnit}`;
	return `${usedValue} ${usedUnit}/${totalValue} ${totalUnit}`;
};

export const UserUsageBar: FC<UserUsageBarProps> = ({
	used,
	total,
	variant = "compact",
	lifetimeUsed,
	lifetimeLabel,
	resetLabel,
}) => {
	const isUnlimited = total === 0 || total === null;
	const percent = isUnlimited ? 0 : Math.min((used / (total || 1)) * 100, 100);
	const tone = getUsageTone(percent, isUnlimited);
	const fillWidth =
		used <= 0 ? "0%" : isUnlimited ? "100%" : `${Math.max(percent, 2)}%`;
	const percentLabel = isUnlimited ? "∞" : `${Math.round(percent)}%`;

	const track = (
		<div className="min-w-0 flex-[1_1_auto] rb-user-usage-track">
			<div
				style={{
					width: fillWidth,
					backgroundImage: usageToneGradients[tone],
				}}
				className="rb-user-usage-fill"
			/>
		</div>
	);

	if (variant === "compact") {
		return (
			<div
				data-tone={tone}
				data-variant={variant}
				className="flex w-full max-w-full flex-col justify-center gap-1 overflow-hidden rb-user-usage"
			>
				{track}
				<div
					dir="ltr"
					className="flex w-full min-w-0 flex-row items-center justify-between gap-2 whitespace-nowrap text-xs font-mono tabular-nums"
				>
					<p className="min-w-0 truncate [unicode-bidi:isolate] rb-user-usage-pair">
						{formatUsagePair(used, total)}
					</p>
					<p className="shrink-0 rb-user-usage-percent">{percentLabel}</p>
				</div>
			</div>
		);
	}

	if (variant === "stacked") {
		return (
			<div
				data-tone={tone}
				data-variant={variant}
				dir="ltr"
				className="flex w-full min-w-0 flex-col gap-1 rb-user-usage"
			>
				{track}
				<div className="flex h-4 items-center justify-between gap-3 whitespace-nowrap text-xs font-mono tabular-nums">
					<p className="truncate rb-user-usage-pair">{formatBytes(used)}</p>
					<p
						className={cn(
							"truncate text-panel-text-muted rb-user-usage-pair",
							isUnlimited && "text-base",
						)}
					>
						{isUnlimited ? "∞" : formatBytes(total)}
					</p>
				</div>
			</div>
		);
	}

	return (
		<div
			data-tone={tone}
			data-variant={variant}
			className="flex w-full max-w-full flex-col gap-0.5 overflow-hidden rb-user-usage"
		>
			<div className="flex w-full min-w-0 items-center gap-0">
				{track}
				<p
					dir="ltr"
					style={{ flex: `0 0 ${PERCENT_SLOT_WIDTH}` }}
					className="text-start font-mono tabular-nums rb-user-usage-percent"
				>
					{percentLabel}
				</p>
			</div>
			<div className="flex w-full min-w-0 items-center gap-2">
				<div
					dir="ltr"
					className="flex min-w-0 flex-[1_1_auto] flex-wrap items-center gap-x-3 gap-y-0.5 text-xs font-mono tabular-nums"
				>
					<p className="min-w-0 flex-[0_1_auto] truncate text-start [unicode-bidi:isolate] rb-user-usage-pair">
						{formatUsagePair(used, total)}
						{resetLabel ? ` · ${resetLabel}` : ""}
					</p>
					{lifetimeUsed !== undefined && (
						<p className="ms-auto shrink-0 truncate text-end text-panel-text-muted [unicode-bidi:isolate]">
							{lifetimeLabel ? `${lifetimeLabel}: ` : ""}
							<span className="font-semibold text-panel-text-secondary">
								{formatBytes(lifetimeUsed)}
							</span>
						</p>
					)}
				</div>
				<div aria-hidden style={{ flex: `0 0 ${PERCENT_SLOT_WIDTH}` }} />
			</div>
		</div>
	);
};
