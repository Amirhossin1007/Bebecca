import { cn } from "lib/cn";
import type { FC } from "react";
import { useTranslation } from "react-i18next";
import { formatBytes } from "utils/formatByte";
import { LocalizedBytesText, LocalizedUsagePairText } from "./LocalizedNumber";
import {
	formatLocalizedPercent,
	isPersianLanguage,
} from "utils/userFormatting";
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
	const { i18n } = useTranslation();
	const lang = i18n.resolvedLanguage || i18n.language || "en";
	const isFa = isPersianLanguage(lang);
	const isUnlimited = total === 0 || total === null;
	const percent = isUnlimited ? 0 : Math.min((used / (total || 1)) * 100, 100);
	const tone = getUsageTone(percent, isUnlimited);
	const fillRatio =
		used <= 0 ? 0 : isUnlimited ? 1 : Math.min(Math.max(percent, 2), 100) / 100;
	const percentLabel = isUnlimited
		? "∞"
		: formatLocalizedPercent(Math.round(percent), lang, {
				maximumFractionDigits: 0,
			});
	const numericDir = isFa ? "rtl" : "ltr";
	const numericClass = isFa
		? "[font-variant-numeric:normal] [font-feature-settings:normal]"
		: "rb-tabular tabular-nums";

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
				style={{ transform: `scaleX(${fillRatio})` }}
				className={cn(
					"h-full w-full origin-left [&:dir(rtl)]:origin-right rounded-full transition-transform duration-[220ms] ease-[cubic-bezier(0.23,1,0.32,1)] motion-reduce:transition-none",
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
					className={cn(
						"flex w-full min-w-0 flex-row items-center justify-between gap-2 whitespace-nowrap text-xs",
						numericClass,
					)}
				>
					<p className="min-w-0 truncate text-start font-semibold text-panel-text-secondary">
						<LocalizedUsagePairText used={used} total={total} lang={lang} />
					</p>
					<p
						className={cn(
							"shrink-0 font-bold",
							numericClass,
							USAGE_TONE_PERCENT_CLASSES[tone],
						)}
					>
						<span dir="ltr" className="inline-block [unicode-bidi:isolate]">
							{percentContent}
						</span>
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
				dir={numericDir}
				className="flex w-full min-w-0 flex-col gap-1"
			>
				{track}
				<div
					className={cn(
						"flex h-4 items-center justify-between gap-3 whitespace-nowrap text-xs",
						numericClass,
					)}
				>
					<p className="truncate font-semibold text-panel-text-secondary">
						<LocalizedBytesText bytes={used} decimals={2} lang={lang} />
					</p>
					<p
						className={cn(
							"truncate font-semibold text-panel-text-muted",
							isUnlimited && "text-base",
						)}
					>
						{isUnlimited ? (
							infinitySymbol
						) : (
							<LocalizedBytesText bytes={total} decimals={2} lang={lang} />
						)}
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
					dir={numericDir}
					style={{ flex: `0 0 ${PERCENT_SLOT_WIDTH}` }}
					className={cn(
						"text-end text-xs font-bold",
						numericClass,
						USAGE_TONE_PERCENT_CLASSES[tone],
					)}
				>
					{percentContent}
				</p>
			</div>
			<div className="flex w-full min-w-0 items-center gap-2">
				<div
					className={cn(
						"flex min-w-0 flex-[1_1_auto] flex-wrap items-center gap-x-3 gap-y-0.5 text-xs",
						numericClass,
					)}
				>
					<p className="min-w-0 flex-[0_1_auto] truncate text-start font-semibold text-panel-text-secondary">
						<LocalizedUsagePairText used={used} total={total} lang={lang} />
						{resetLabel ? ` · ${resetLabel}` : ""}
					</p>
					{lifetimeUsed !== undefined && (
						<p className="ms-auto shrink-0 truncate text-end text-panel-text-muted">
							{lifetimeLabel ? `${lifetimeLabel}: ` : ""}
							<span className="inline-block font-semibold text-panel-text-secondary">
								<LocalizedBytesText
									bytes={lifetimeUsed}
									decimals={2}
									lang={lang}
								/>
							</span>
						</p>
					)}
				</div>
				<div aria-hidden style={{ flex: `0 0 ${PERCENT_SLOT_WIDTH}` }} />
			</div>
		</div>
	);
};
