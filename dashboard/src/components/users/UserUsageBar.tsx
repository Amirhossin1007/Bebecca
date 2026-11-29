import { cn } from "lib/cn";
import type { FC } from "react";
import { formatBytes } from "utils/formatByte";
import {
	getUsageTone,
	USAGE_TONE_BAR_CLASSES,
	USAGE_TONE_PERCENT_CLASSES,
} from "./userColors";

type UserUsageBarProps = {
	used: number;
	total: number | null;
	variant?: "compact" | "detailed" | "stacked";
	lifetimeUsed?: number;
	lifetimeLabel?: string;
	resetLabel?: string;
	unlimitedLabel?: string;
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
	unlimitedLabel,
}) => {
	const isUnlimited = total === 0 || total === null;
	const percent = isUnlimited ? 0 : Math.min((used / (total || 1)) * 100, 100);
	const tone = getUsageTone(percent, isUnlimited);
	const fillWidth =
		used <= 0 ? "0%" : isUnlimited ? "100%" : `${Math.max(percent, 2)}%`;
	const percentLabel = isUnlimited ? "∞" : `${Math.round(percent)}%`;

	const track = (
		<div
			data-slot="usage-track"
			className={cn(
				"w-full min-w-0 flex-[1_1_auto] overflow-hidden rounded-full bg-panel-elevated",
				variant === "stacked" ? "h-2" : "h-1.5",
			)}
		>
			<div
				data-slot="usage-fill"
				style={{ width: fillWidth }}
				className={cn(
					"h-full rounded-full transition-[width] duration-300 ease-[cubic-bezier(0.23,1,0.32,1)]",
					USAGE_TONE_BAR_CLASSES[tone],
				)}
			/>
		</div>
	);

	const infinitySymbol = (
		<>
			<span aria-hidden={Boolean(unlimitedLabel) || undefined}>∞</span>
			{unlimitedLabel ? (
				<span className="sr-only">{unlimitedLabel}</span>
			) : null}
		</>
	);

	const percentContent = isUnlimited ? infinitySymbol : percentLabel;

	if (variant === "compact") {
		return (
			<div
				data-slot="user-usage"
				data-tone={tone}
				data-variant={variant}
				className="flex w-full max-w-full flex-col justify-center gap-1 overflow-hidden"
			>
				{track}
				<div
					dir="ltr"
					className="flex w-full min-w-0 flex-row items-center justify-between gap-2 whitespace-nowrap font-mono text-xs tabular-nums"
				>
					<p className="min-w-0 truncate font-semibold text-panel-text-secondary [unicode-bidi:isolate]">
						{formatUsagePair(used, total)}
					</p>
					<p
						className={cn(
							"shrink-0 font-bold tabular-nums",
							USAGE_TONE_PERCENT_CLASSES[tone],
						)}
					>
						{percentContent}
					</p>
				</div>
			</div>
		);
	}

	if (variant === "stacked") {
		return (
			<div
				data-slot="user-usage"
				data-tone={tone}
				data-variant={variant}
				dir="ltr"
				className="flex w-full min-w-0 flex-col gap-1"
			>
				{track}
				<div className="flex h-4 items-center justify-between gap-3 whitespace-nowrap font-mono text-xs tabular-nums">
					<p className="truncate font-semibold text-panel-text-secondary">
						{formatBytes(used)}
					</p>
					<p
						className={cn(
							"truncate font-semibold text-panel-text-muted",
							isUnlimited && "text-base",
						)}
					>
						{isUnlimited ? infinitySymbol : formatBytes(total)}
					</p>
				</div>
			</div>
		);
	}

	return (
		<div
			data-slot="user-usage"
			data-tone={tone}
			data-variant={variant}
			className="flex w-full max-w-full flex-col gap-0.5 overflow-hidden"
		>
			<div className="flex w-full min-w-0 items-center gap-2">
				{track}
				<p
					dir="ltr"
					style={{ flex: `0 0 ${PERCENT_SLOT_WIDTH}` }}
					className={cn(
						"text-end font-mono text-xs font-bold tabular-nums",
						USAGE_TONE_PERCENT_CLASSES[tone],
					)}
				>
					{percentContent}
				</p>
			</div>
			<div className="flex w-full min-w-0 items-center gap-2">
				<div
					dir="ltr"
					className="flex min-w-0 flex-[1_1_auto] flex-wrap items-center gap-x-3 gap-y-0.5 font-mono text-xs tabular-nums"
				>
					<p className="min-w-0 flex-[0_1_auto] truncate text-start font-semibold text-panel-text-secondary [unicode-bidi:isolate]">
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
