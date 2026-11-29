import { cn } from "lib/cn";
import { HardDrive, Radio, ShieldCheck, Users } from "lucide-react";
import { memo, type ReactNode } from "react";
import { useTranslation } from "react-i18next";
import { formatBytes } from "utils/formatByte";
import type {
	UsersOverviewSelection,
	UsersOverviewTarget,
} from "utils/usersOverview";
import { USER_STATUS_TONES } from "./userColors";

const latinNumber = new Intl.NumberFormat("en-US", {
	maximumFractionDigits: 0,
});

const count = (value: number | null | undefined) =>
	value === null || value === undefined ? "—" : latinNumber.format(value);

const percent = (value: number) => latinNumber.format(value);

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
			"group flex h-full w-full cursor-pointer touch-manipulation flex-col justify-between gap-2.5 px-4 py-3.5 text-start transition-[background-color,box-shadow] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] select-none active:bg-panel-elevated/60 min-[769px]:hover:bg-panel-elevated/35 focus-visible:z-10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-panel-accent sm:px-5 sm:py-4",
			active &&
				"bg-panel-accent/[0.06] shadow-[inset_0_2px_0_0_var(--rb-panel-accent)] min-[769px]:hover:bg-panel-accent/[0.09]",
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
	const share = (value: number, of: number) =>
		of > 0 ? (value / of) * 100 : 0;
	const denominator = totals || total || 1;
	const onlinePercent = share(online, denominator);
	const activePercent = share(active, denominator);
	const limitPercent = usersLimit
		? Math.min(100, share(total, usersLimit))
		: null;
	const avgUsage =
		usage !== null && total > 0 ? formatBytes(Math.round(usage / total)) : null;

	return (
		<section
			data-slot="users-overview-band"
			className={cn(
				"flex flex-col overflow-hidden",
				!bare &&
					"rounded-[20px] border border-panel-border bg-panel-surface shadow-[0_1px_2px_rgba(0,0,0,0.03),inset_0_1px_0_0_rgba(255,255,255,0.06)]",
			)}
			aria-label={t("usersStatusBreakdown")}
		>
			<div className="grid grid-cols-2 lg:grid-cols-4">
				<OverviewCellButton
					label={t("usersTable.total")}
					onSelect={() => onSelect({ kind: "all" })}
					className="border-b border-e border-panel-border/65 lg:border-b-0"
				>
					<div className="flex w-full items-center justify-between gap-2">
						<div className="flex min-w-0 items-center gap-2">
							<span className="flex size-7 shrink-0 items-center justify-center rounded-[9px] bg-panel-elevated/85 text-panel-text-secondary transition-colors min-[769px]:group-hover:bg-panel-elevated min-[769px]:group-hover:text-panel-text">
								<Users aria-hidden="true" className="size-3.5" />
							</span>
							<span className="truncate text-xs font-medium text-panel-text-secondary">
								{t("usersTable.total")}
							</span>
						</div>
						{usersLimit ? (
							<span
								dir="ltr"
								className="shrink-0 text-[11px] font-medium text-panel-text-muted rb-tabular tabular-nums [unicode-bidi:isolate]"
							>
								/ {count(usersLimit)}
							</span>
						) : null}
					</div>
					<span
						dir="ltr"
						className="text-[1.375rem] font-bold leading-none tracking-[-0.025em] text-panel-text rb-tabular tabular-nums sm:text-[1.5rem] [unicode-bidi:isolate]"
					>
						{count(total)}
					</span>
					{limitPercent !== null ? (
						<div className="flex min-h-4 w-full items-center gap-2">
							<div className="h-1 flex-1 overflow-hidden rounded-full bg-panel-elevated">
								<div
									className="h-full rounded-full bg-panel-accent transition-[width] duration-500 ease-[cubic-bezier(0.23,1,0.32,1)]"
									style={{ width: `${limitPercent}%` }}
								/>
							</div>
							<span
								dir="ltr"
								className="shrink-0 text-[11px] font-medium text-panel-text-muted rb-tabular tabular-nums [unicode-bidi:isolate]"
							>
								{percent(limitPercent)}%
							</span>
						</div>
					) : (
						<span className="flex min-h-4 items-center text-[11px] font-medium text-panel-text-muted">
							{t("users")}
						</span>
					)}
				</OverviewCellButton>

				<OverviewCellButton
					label={t("onlineStatus.online")}
					active={selection.online}
					onSelect={() => onSelect({ kind: "online" })}
					className="border-b border-panel-border/65 lg:border-b-0 lg:border-e"
				>
					<div className="flex w-full items-center justify-between gap-2">
						<div className="flex min-w-0 items-center gap-2">
							<span
								className={cn(
									"flex size-7 shrink-0 items-center justify-center rounded-[9px] transition-colors",
									selection.online
										? "bg-panel-accent/15 text-panel-accent"
										: "bg-panel-elevated/85 text-panel-text-secondary min-[769px]:group-hover:bg-panel-elevated min-[769px]:group-hover:text-panel-text",
								)}
							>
								<Radio aria-hidden="true" className="size-3.5" />
							</span>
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
						</div>
						<span
							dir="ltr"
							className="shrink-0 text-[11px] font-medium text-panel-text-muted rb-tabular tabular-nums [unicode-bidi:isolate]"
						>
							{percent(onlinePercent)}%
						</span>
					</div>
					<span
						dir="ltr"
						className={cn(
							"text-[1.375rem] font-bold leading-none tracking-[-0.025em] rb-tabular tabular-nums sm:text-[1.5rem] [unicode-bidi:isolate]",
							selection.online ? "text-panel-accent" : "text-panel-text",
						)}
					>
						{count(online)}
					</span>
					<div className="flex min-h-4 w-full items-center">
						<div className="h-1 w-full overflow-hidden rounded-full bg-panel-elevated">
							<div
								className="h-full rounded-full bg-panel-accent transition-[width] duration-500 ease-[cubic-bezier(0.23,1,0.32,1)]"
								style={{
									width: `${online > 0 ? Math.max(3, onlinePercent) : 0}%`,
								}}
							/>
						</div>
					</div>
				</OverviewCellButton>

				<OverviewCellButton
					label={t("status.active")}
					active={selection.status === "active"}
					onSelect={() => onSelect({ kind: "status", status: "active" })}
					className="border-e border-panel-border/65"
				>
					<div className="flex w-full items-center justify-between gap-2">
						<div className="flex min-w-0 items-center gap-2">
							<span
								className={cn(
									"flex size-7 shrink-0 items-center justify-center rounded-[9px] transition-colors",
									selection.status === "active"
										? "bg-panel-accent/15 text-panel-accent"
										: "bg-panel-elevated/85 text-panel-text-secondary min-[769px]:group-hover:bg-panel-elevated min-[769px]:group-hover:text-panel-text",
								)}
							>
								<ShieldCheck aria-hidden="true" className="size-3.5" />
							</span>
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
						</div>
						<span
							dir="ltr"
							className="shrink-0 text-[11px] font-medium text-panel-text-muted rb-tabular tabular-nums [unicode-bidi:isolate]"
						>
							{percent(activePercent)}%
						</span>
					</div>
					<span
						dir="ltr"
						className={cn(
							"text-[1.375rem] font-bold leading-none tracking-[-0.025em] rb-tabular tabular-nums sm:text-[1.5rem] [unicode-bidi:isolate]",
							selection.status === "active"
								? "text-panel-accent"
								: "text-panel-text",
						)}
					>
						{count(active)}
					</span>
					<div className="flex min-h-4 w-full items-center">
						<div className="h-1 w-full overflow-hidden rounded-full bg-panel-elevated">
							<div
								className="h-full rounded-full bg-emerald-500 transition-[width] duration-500 ease-[cubic-bezier(0.23,1,0.32,1)]"
								style={{
									width: `${active > 0 ? Math.max(3, activePercent) : 0}%`,
								}}
							/>
						</div>
					</div>
				</OverviewCellButton>

				<OverviewCellButton
					label={usageLabel ?? t("usersTable.listUsage")}
					active={selection.usage}
					onSelect={() => onSelect({ kind: "usage" })}
				>
					<div className="flex w-full items-center justify-between gap-2">
						<div className="flex min-w-0 items-center gap-2">
							<span
								className={cn(
									"flex size-7 shrink-0 items-center justify-center rounded-[9px] transition-colors",
									selection.usage
										? "bg-panel-accent/15 text-panel-accent"
										: "bg-panel-elevated/85 text-panel-text-secondary min-[769px]:group-hover:bg-panel-elevated min-[769px]:group-hover:text-panel-text",
								)}
							>
								<HardDrive aria-hidden="true" className="size-3.5" />
							</span>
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
						</div>
					</div>
					<span
						dir="ltr"
						className={cn(
							"text-[1.375rem] font-bold leading-none tracking-[-0.025em] rb-tabular tabular-nums sm:text-[1.5rem] [unicode-bidi:isolate]",
							selection.usage ? "text-panel-accent" : "text-panel-text",
						)}
					>
						{usage === null ? "—" : formatBytes(usage)}
					</span>
					<p className="flex min-h-4 items-center gap-1 text-[11px] font-medium text-panel-text-muted">
						{avgUsage ? (
							<>
								<span
									dir="ltr"
									className="rb-tabular tabular-nums [unicode-bidi:isolate]"
								>
									{avgUsage}
								</span>
								<span>/</span>
								<span>{t("user")}</span>
							</>
						) : (
							<span>&nbsp;</span>
						)}
					</p>
				</OverviewCellButton>
			</div>

			<div className="flex flex-col gap-2 border-t border-panel-border/65 bg-panel-main/25 px-4 py-2.5 sm:px-5 sm:py-3">
				<div className="flex h-[5px] w-full gap-[2px] overflow-hidden rounded-full bg-panel-elevated/70">
					{STATUS_ORDER.map((key) => {
						const value = breakdown[key] ?? 0;
						if (!value) return null;
						return (
							<span
								key={key}
								className={cn(
									"h-full first:rounded-s-full last:rounded-e-full transition-[width] duration-300 ease-[cubic-bezier(0.23,1,0.32,1)]",
									USER_STATUS_TONES[key].dot,
								)}
								style={{ width: `${share(value, totals || 1)}%` }}
								title={`${t(`status.${key}`)}: ${value}`}
							/>
						);
					})}
				</div>

				<div className="flex flex-wrap items-center gap-1">
					{STATUS_ORDER.map((key) => {
						const isSelected = selection.status === key;
						return (
							<button
								key={key}
								type="button"
								aria-label={t(`status.${key}`)}
								aria-pressed={isSelected}
								onClick={() => onSelect({ kind: "status", status: key })}
								className={cn(
									"inline-flex h-8 cursor-pointer touch-manipulation items-center gap-1.5 rounded-[10px] border px-2.5 text-xs transition-[background-color,border-color,color,transform] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] select-none active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-panel-accent max-md:min-h-11",
									isSelected
										? "border-panel-accent/35 bg-panel-accent/10 text-panel-accent min-[769px]:hover:bg-panel-accent/15"
										: "border-transparent text-panel-text-secondary min-[769px]:hover:bg-panel-elevated/70 min-[769px]:hover:text-panel-text",
								)}
							>
								<span
									aria-hidden="true"
									className={cn(
										"size-1.5 shrink-0 rounded-full",
										USER_STATUS_TONES[key].dot,
									)}
								/>
								<span className="font-medium">{t(`status.${key}`)}</span>
								<span
									dir="ltr"
									className={cn(
										"font-semibold rb-tabular tabular-nums [unicode-bidi:isolate]",
										isSelected ? "text-panel-accent" : "text-panel-text",
									)}
								>
									{count(breakdown[key] ?? 0)}
								</span>
							</button>
						);
					})}
				</div>
			</div>
		</section>
	);
});
