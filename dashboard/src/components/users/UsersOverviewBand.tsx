import { cn } from "lib/cn";
import { memo, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { LocalizedBytesText } from "components/users/LocalizedNumber";
import {
	formatLocalizedNumber,
	formatLocalizedSharePercent,
	isPersianLanguage,
} from "utils/userFormatting";
import type {
	UsersOverviewSelection,
	UsersOverviewTarget,
} from "utils/usersOverview";

export type OverviewStatusKey =
	| "active"
	| "expired"
	| "limited"
	| "on_hold"
	| "disabled";

export type UsersOverviewBandProps = {
	total: number;
	usersLimit?: number | null;
	active: number;
	online: number;
	usage: number | null;
	usageLabel?: string;
	breakdown: Partial<Record<OverviewStatusKey, number>>;
	locale: string;
	bare?: boolean;
	selection: UsersOverviewSelection;
	onSelect: (target: UsersOverviewTarget) => void;
};

const STATUS_ORDER: OverviewStatusKey[] = [
	"active",
	"expired",
	"limited",
	"on_hold",
	"disabled",
];

type OverviewCellButtonProps = {
	label: string;
	active?: boolean;
	onSelect: () => void;
	className?: string;
	children: ReactNode;
};

const OverviewCellButton = ({
	label,
	active = false,
	onSelect,
	className,
	children,
}: OverviewCellButtonProps) => (
	<button
		type="button"
		aria-label={label}
		aria-pressed={active}
		title={label}
		onClick={onSelect}
		className={cn(
			"group relative flex h-full w-full cursor-pointer touch-manipulation flex-col justify-between gap-1 px-3 py-2 text-start transition-[background-color,color,box-shadow] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] select-none active:bg-panel-elevated/70 focus-visible:z-10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-panel-accent min-[769px]:hover:bg-panel-elevated/50 max-md:min-h-11 sm:px-3.5 md:flex-row md:items-center md:justify-start md:gap-2.5 md:py-2.5",
			active &&
				"bg-panel-accent/[0.07] shadow-[inset_0_2px_0_0_var(--rb-panel-accent)] min-[769px]:hover:bg-panel-accent/[0.11]",
			className,
		)}
	>
		{children}
	</button>
);

export const UsersOverviewBand = memo(function UsersOverviewBand({
	total,
	usersLimit,
	active,
	online,
	usage,
	usageLabel,
	breakdown,
	locale,
	bare = false,
	selection,
	onSelect,
}: UsersOverviewBandProps) {
	const { t } = useTranslation();
	const isFa = isPersianLanguage(locale);
	const numDir = isFa ? "rtl" : "ltr";
	const numericClass = isFa
		? "[font-variant-numeric:normal] [font-feature-settings:normal]"
		: "rb-tabular tabular-nums";
	const fmtCount = (value: number | null | undefined) =>
		value === null || value === undefined
			? "—"
			: formatLocalizedNumber(value, locale, { maximumFractionDigits: 1 });
	const totals = STATUS_ORDER.reduce(
		(sum, key) => sum + (breakdown[key] ?? 0),
		0,
	);
	const denominator = totals || total;

	return (
		<section
			data-slot="users-overview-band"
			className={cn(
				"relative overflow-hidden",
				!bare &&
					"w-full rounded-[16px] border border-panel-border/80 bg-panel-surface md:w-fit md:max-w-full",
			)}
			aria-label={t("usersStatusBreakdown")}
		>
			<div className="grid grid-cols-2 md:flex md:flex-wrap md:items-stretch">
				<OverviewCellButton
					label={t("usersTable.total")}
					onSelect={() => onSelect({ kind: "all" })}
					className="border-b border-e border-panel-border/60 md:w-auto md:border-b-0"
				>
					<span className="truncate text-xs font-medium text-panel-text-secondary">
						{t("usersTable.total")}
					</span>
					<div className="flex flex-wrap items-baseline gap-x-1.5 gap-y-0.5">
						<span
							dir={numDir}
							className={cn(
								"text-[1.05rem] font-semibold leading-none text-panel-text sm:text-[1.125rem] [unicode-bidi:isolate]",
								numericClass,
							)}
						>
							{fmtCount(total)}
						</span>
						{usersLimit ? (
							<span
								dir={numDir}
								className={cn(
									"shrink-0 text-[11px] font-medium text-panel-text-muted [unicode-bidi:isolate]",
									numericClass,
								)}
							>
								{isFa
									? `از ${fmtCount(usersLimit)}`
									: `/ ${fmtCount(usersLimit)}`}
							</span>
						) : null}
					</div>
				</OverviewCellButton>

				<OverviewCellButton
					label={t("onlineStatus.online")}
					active={selection.online}
					onSelect={() => onSelect({ kind: "online" })}
					className="border-b border-panel-border/60 md:w-auto md:border-b-0 md:border-e"
				>
					<span className="inline-flex min-w-0 items-center gap-1.5">
						<span
							aria-hidden="true"
							className={cn(
								"size-1.5 shrink-0 rounded-full",
								online > 0
									? "bg-green-600 dark:bg-panel-success"
									: "bg-panel-text-muted/60",
							)}
						/>
						<span
							className={cn(
								"truncate text-xs font-medium",
								selection.online
									? "text-panel-accent"
									: "text-panel-text-secondary",
							)}
						>
							{t("onlineStatus.online")}
						</span>
					</span>
					<div className="flex flex-wrap items-baseline gap-x-1.5 gap-y-0.5">
						<span
							dir={numDir}
							className={cn(
								"text-[1.05rem] font-semibold leading-none sm:text-[1.125rem] [unicode-bidi:isolate]",
								numericClass,
								selection.online ? "text-panel-accent" : "text-panel-text",
							)}
						>
							{fmtCount(online)}
						</span>
						<span
							dir="ltr"
							className={cn(
								"shrink-0 rounded-md bg-panel-elevated/70 px-1.5 py-0.5 text-[11px] font-medium leading-none text-panel-text-muted [unicode-bidi:isolate]",
								isFa
									? "[font-variant-numeric:normal] [font-feature-settings:normal]"
									: "rb-tabular tabular-nums",
							)}
						>
							{formatLocalizedSharePercent(online, denominator, locale)}
						</span>
					</div>
				</OverviewCellButton>

				<OverviewCellButton
					label={t("status.active")}
					active={selection.status === "active"}
					onSelect={() => onSelect({ kind: "status", status: "active" })}
					className="border-e border-panel-border/60 md:w-auto"
				>
					<span
						className={cn(
							"truncate text-xs font-medium",
							selection.status === "active"
								? "text-panel-accent"
								: "text-panel-text-secondary",
						)}
					>
						{t("status.active")}
					</span>
					<div className="flex flex-wrap items-baseline gap-x-1.5 gap-y-0.5">
						<span
							dir={numDir}
							className={cn(
								"text-[1.05rem] font-semibold leading-none sm:text-[1.125rem] [unicode-bidi:isolate]",
								numericClass,
								selection.status === "active"
									? "text-panel-accent"
									: "text-panel-text",
							)}
						>
							{fmtCount(active)}
						</span>
						<span
							dir="ltr"
							className={cn(
								"shrink-0 rounded-md bg-panel-elevated/70 px-1.5 py-0.5 text-[11px] font-medium leading-none text-panel-text-muted [unicode-bidi:isolate]",
								isFa
									? "[font-variant-numeric:normal] [font-feature-settings:normal]"
									: "rb-tabular tabular-nums",
							)}
						>
							{formatLocalizedSharePercent(active, denominator, locale)}
						</span>
					</div>
				</OverviewCellButton>

				<OverviewCellButton
					label={usageLabel ?? t("usersTable.listUsage")}
					active={selection.usage}
					onSelect={() => onSelect({ kind: "usage" })}
					className="md:w-auto"
				>
					<span
						className={cn(
							"truncate text-xs font-medium",
							selection.usage
								? "text-panel-accent"
								: "text-panel-text-secondary",
						)}
					>
						{usageLabel ?? t("usersTable.listUsage")}
					</span>
					<span
						className={cn(
							"text-[1.05rem] font-semibold leading-none sm:text-[1.125rem]",
							numericClass,
							selection.usage ? "text-panel-accent" : "text-panel-text",
						)}
					>
						{usage === null ? (
							"—"
						) : (
							<LocalizedBytesText bytes={usage} decimals={2} lang={locale} />
						)}
					</span>
				</OverviewCellButton>
			</div>
		</section>
	);
});
