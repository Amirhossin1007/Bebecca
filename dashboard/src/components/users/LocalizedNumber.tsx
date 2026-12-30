import { cn } from "lib/cn";
import type { FC } from "react";
import {
	formatLocalizedBytesParts,
	formatLocalizedId,
	formatLocalizedNumber,
	formatLocalizedPercent,
	isPersianLanguage,
} from "utils/userFormatting";

const ltrNumClass =
	"inline-block [unicode-bidi:isolate] rb-tabular tabular-nums";

export const LocalizedBytesText: FC<{
	bytes: number;
	decimals?: number;
	lang: string;
	className?: string;
}> = ({ bytes, decimals = 2, lang, className }) => {
	const [value, unit] = formatLocalizedBytesParts(bytes, decimals, lang);
	return (
		<span
			dir="ltr"
			className={cn(
				"inline-block whitespace-nowrap rb-tabular tabular-nums [unicode-bidi:isolate]",
				className,
			)}
		>
			{`${value} ${unit}`}
		</span>
	);
};

export const LocalizedSpeedText: FC<{
	bytesPerSecond: number;
	lang: string;
	className?: string;
}> = ({ bytesPerSecond, lang, className }) => {
	const [value, unit] = formatLocalizedBytesParts(bytesPerSecond, 2, lang);
	return (
		<span
			dir="ltr"
			className={cn(
				"inline-block whitespace-nowrap rb-tabular tabular-nums [unicode-bidi:isolate]",
				className,
			)}
		>
			{`${value} ${unit}/s`}
		</span>
	);
};

export const LocalizedUsagePairText: FC<{
	used: number;
	total: number | null;
	lang: string;
	className?: string;
}> = ({ used, total, lang, className }) => {
	const isFa = isPersianLanguage(lang);
	const [usedValue, usedUnit] = formatLocalizedBytesParts(used, 2, lang);
	if (total === 0 || total === null) {
		if (isFa) {
			return (
				<span
					dir="rtl"
					className={cn(
						"inline-flex items-baseline gap-1 whitespace-nowrap [unicode-bidi:isolate]",
						className,
					)}
				>
					<span dir="ltr" className={ltrNumClass}>
						{`${usedValue} ${usedUnit}`}
					</span>
					<span>از ∞</span>
				</span>
			);
		}
		return (
			<span
				dir="ltr"
				className={cn(
					"inline-flex items-baseline gap-1 whitespace-nowrap [unicode-bidi:isolate] rb-tabular tabular-nums",
					className,
				)}
			>
				<span dir="ltr" className={ltrNumClass}>
					{usedValue}
				</span>
				<span>{usedUnit}</span>
				<span>/∞</span>
			</span>
		);
	}
	const [totalValue, totalUnit] = formatLocalizedBytesParts(total, 2, lang);
	if (isFa) {
		return (
			<span
				dir="rtl"
				className={cn(
					"inline-flex items-baseline gap-1 whitespace-nowrap [unicode-bidi:isolate]",
					className,
				)}
			>
				<span dir="ltr" className={ltrNumClass}>
					{usedUnit === totalUnit ? usedValue : `${usedValue} ${usedUnit}`}
				</span>
				<span>از</span>
				<span dir="ltr" className={ltrNumClass}>
					{`${totalValue} ${totalUnit}`}
				</span>
			</span>
		);
	}
	return (
		<span
			dir="ltr"
			className={cn(
				"inline-block whitespace-nowrap rb-tabular tabular-nums [unicode-bidi:isolate]",
				className,
			)}
		>
			{usedUnit === totalUnit
				? `${usedValue}/${totalValue} ${totalUnit}`
				: `${usedValue} ${usedUnit}/${totalValue} ${totalUnit}`}
		</span>
	);
};

export const LocalizedIdText: FC<{
	id: number;
	lang: string;
	className?: string;
}> = ({ id, lang, className }) => {
	const isFa = isPersianLanguage(lang);
	return (
		<span
			dir="ltr"
			className={cn(
				"inline-block whitespace-nowrap [unicode-bidi:isolate]",
				isFa
					? "[font-variant-numeric:normal] [font-feature-settings:normal]"
					: "rb-tabular tabular-nums",
				className,
			)}
		>
			{formatLocalizedId(id, lang)}
		</span>
	);
};

export const LocalizedPercentText: FC<{
	value: number;
	lang: string;
	options?: Intl.NumberFormatOptions;
	className?: string;
}> = ({ value, lang, options, className }) => {
	const isFa = isPersianLanguage(lang);
	return (
		<span
			dir="ltr"
			className={cn(
				"inline-block whitespace-nowrap [unicode-bidi:isolate]",
				isFa
					? "[font-variant-numeric:normal] [font-feature-settings:normal]"
					: "rb-tabular tabular-nums",
				className,
			)}
		>
			{formatLocalizedPercent(value, lang, options)}
		</span>
	);
};

export const LocalizedDecimalText: FC<{
	value: number;
	lang: string;
	options?: Intl.NumberFormatOptions;
	className?: string;
}> = ({ value, lang, options, className }) => {
	const isFa = isPersianLanguage(lang);
	return (
		<span
			dir="ltr"
			className={cn(
				"inline-block whitespace-nowrap [unicode-bidi:isolate]",
				isFa
					? "[font-variant-numeric:normal] [font-feature-settings:normal]"
					: "rb-tabular tabular-nums",
				className,
			)}
		>
			{formatLocalizedNumber(value, lang, options)}
		</span>
	);
};
