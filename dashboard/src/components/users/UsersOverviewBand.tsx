import { cn } from "lib/cn";
import { memo, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { formatBytes } from "utils/formatByte";
import type {
	UsersOverviewSelection,
	UsersOverviewTarget,
} from "utils/usersOverview";

const latinNumber = new Intl.NumberFormat("en-US", {
	maximumFractionDigits: 1,
});

const count = (value: number | null | undefined) =>
	value === null || value === undefined ? "—" : latinNumber.format(value);

const percent = (value: number) => latinNumber.format(value);

const formatSharePercent = (part: number, whole: number) => {
	if (whole <= 0 || part <= 0) return "0";
	if (part >= whole) return "100";
	const raw = (part / whole) * 100;
	if (raw < 0.1) return "<0.1";
	if (raw > 99.9) return ">99.9";
	return percent(raw);
};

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

type OverviewTileButtonProps = {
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
}: OverviewTileButtonProps) => (
	<button
		type="button"
		aria-label={label}
		aria-pressed={active}
		title={label}
		onClick={onSelect}
		className={cn(
			"group relative flex h-full w-full cursor-pointer touch-manipulation flex-col justify-between gap-1 px-3 py-2 text-start transition-[background-color,color,box-shadow] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] select-none active:bg-panel-elevated/70 focus-visible:z-10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-panel-accent min-[769px]:hover:bg-panel-elevated/50 max-md:min-h-11 sm:px-4 sm:py-2.5",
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
	locale: _locale,
	bare = false,
	selection,
	onSelect,
}: UsersOverviewBandProps) {
	const { t } = useTranslation();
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
					"rounded-[20px] border border-panel-border/80 bg-panel-surface",
			)}
			aria-label={t("usersStatusBreakdown")}
		>
			<div className="grid grid-cols-2 md:grid-cols-4">
				<OverviewCellButton
					label={t("usersTable.total")}
					onSelect={() => onSelect({ kind: "all" })}
					className="border-b border-e border-panel-border/60 md:border-b-0"
				>
					<span className="w-full truncate text-[11.5px] font-medium text-panel-text-secondary">
						{t("usersTable.total")}
					</span>
					<div className="flex w-full flex-wrap items-baseline gap-x-1.5 gap-y-0.5">
						<span
							dir="ltr"
							className="text-[1.125rem] font-semibold leading-none tracking-[-0.025em] text-panel-text rb-tabular tabular-nums sm:text-[1.25rem] [unicode-bidi:isolate]"
						>
							{count(total)}
						</span>
						{usersLimit ? (
							<span
								dir="ltr"
								className="shrink-0 text-[11px] font-medium text-panel-text-muted rb-tabular tabular-nums [unicode-bidi:isolate]"
							>
								/ {count(usersLimit)}
							</span>
						) : null}
					</div>
				</OverviewCellButton>

				<OverviewCellButton
					label={t("onlineStatus.online")}
					active={selection.online}
					onSelect={() => onSelect({ kind: "online" })}
					className="border-b border-panel-border/60 md:border-b-0 md:border-e"
				>
					<span className="inline-flex w-full min-w-0 items-center gap-1.5">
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
								"truncate text-[11.5px] font-medium",
								selection.online
									? "text-panel-accent"
									: "text-panel-text-secondary",
							)}
						>
							{t("onlineStatus.online")}
						</span>
					</span>
					<div className="flex w-full flex-wrap items-baseline gap-x-1.5 gap-y-0.5">
						<span
							dir="ltr"
							className={cn(
								"text-[1.125rem] font-semibold leading-none tracking-[-0.025em] rb-tabular tabular-nums sm:text-[1.25rem] [unicode-bidi:isolate]",
								selection.online ? "text-panel-accent" : "text-panel-text",
							)}
						>
							{count(online)}
						</span>
						<span
							dir="ltr"
							className="shrink-0 text-[11px] font-medium text-panel-text-muted rb-tabular tabular-nums [unicode-bidi:isolate]"
						>
							{formatSharePercent(online, denominator)}%
						</span>
					</div>
				</OverviewCellButton>

				<OverviewCellButton
					label={t("status.active")}
					active={selection.status === "active"}
					onSelect={() => onSelect({ kind: "status", status: "active" })}
					className="border-e border-panel-border/60"
				>
					<span
						className={cn(
							"w-full truncate text-[11.5px] font-medium",
							selection.status === "active"
								? "text-panel-accent"
								: "text-panel-text-secondary",
						)}
					>
						{t("status.active")}
					</span>
					<div className="flex w-full flex-wrap items-baseline gap-x-1.5 gap-y-0.5">
						<span
							dir="ltr"
							className={cn(
								"text-[1.125rem] font-semibold leading-none tracking-[-0.025em] rb-tabular tabular-nums sm:text-[1.25rem] [unicode-bidi:isolate]",
								selection.status === "active"
									? "text-panel-accent"
									: "text-panel-text",
							)}
						>
							{count(active)}
						</span>
						<span
							dir="ltr"
							className="shrink-0 text-[11px] font-medium text-panel-text-muted rb-tabular tabular-nums [unicode-bidi:isolate]"
						>
							{formatSharePercent(active, denominator)}%
						</span>
					</div>
				</OverviewCellButton>

				<OverviewCellButton
					label={usageLabel ?? t("usersTable.listUsage")}
					active={selection.usage}
					onSelect={() => onSelect({ kind: "usage" })}
				>
					<span
						className={cn(
							"w-full truncate text-[11.5px] font-medium",
							selection.usage
								? "text-panel-accent"
								: "text-panel-text-secondary",
						)}
					>
						{usageLabel ?? t("usersTable.listUsage")}
					</span>
					<div className="flex w-full flex-wrap items-baseline gap-x-2 gap-y-0.5">
						<span
							dir="ltr"
							className={cn(
								"text-[1.125rem] font-semibold leading-none tracking-[-0.025em] rb-tabular tabular-nums sm:text-[1.25rem] [unicode-bidi:isolate]",
								selection.usage ? "text-panel-accent" : "text-panel-text",
							)}
						>
							{usage === null ? "—" : formatBytes(usage)}
						</span>
					</div>
				</OverviewCellButton>
			</div>
		</section>
	);
});
