import { cn } from "lib/cn";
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
			"group flex h-full w-full cursor-pointer touch-manipulation flex-col justify-between gap-2.5 px-4 py-3.5 text-start transition-[background-color,box-shadow] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] select-none active:bg-panel-elevated/60 min-[769px]:hover:bg-panel-elevated/40 focus-visible:z-10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-panel-accent sm:px-5 sm:py-4",
			active &&
				"bg-panel-accent/[0.08] shadow-[inset_0_-2px_0_0_var(--rb-panel-accent)] min-[769px]:hover:bg-panel-accent/[0.11]",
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
				!bare && "rounded-[20px] border border-panel-border bg-panel-surface",
			)}
			aria-label={t("usersStatusBreakdown")}
		>
			<div className="grid grid-cols-2 lg:grid-cols-4">
				<OverviewCellButton
					label={t("usersTable.total")}
					onSelect={() => onSelect({ kind: "all" })}
					className="border-b border-e border-panel-border/70 lg:border-b-0"
				>
					<div className="flex w-full items-center justify-between gap-2">
						<span className="truncate text-xs font-medium text-panel-text-secondary">
							{t("usersTable.total")}
						</span>
						{usersLimit ? (
							<span
								dir="ltr"
								className="shrink-0 text-xs font-medium text-panel-text-muted rb-tabular tabular-nums [unicode-bidi:isolate]"
							>
								/ {count(usersLimit)}
							</span>
						) : null}
					</div>
					<div className="flex items-baseline gap-2">
						<span
							dir="ltr"
							className="text-[1.625rem] font-bold leading-none tracking-tight text-panel-text rb-tabular tabular-nums sm:text-[1.75rem] [unicode-bidi:isolate]"
						>
							{count(total)}
						</span>
					</div>
					{limitPercent !== null ? (
						<div className="flex w-full items-center gap-2">
							<div className="h-1.5 flex-1 overflow-hidden rounded-full bg-panel-elevated">
								<div
									className="h-full rounded-full bg-panel-accent transition-[width] duration-500 ease-[cubic-bezier(0.23,1,0.32,1)]"
									style={{ width: `${limitPercent}%` }}
								/>
							</div>
							<span
								dir="ltr"
								className="shrink-0 text-xs text-panel-text-muted rb-tabular tabular-nums [unicode-bidi:isolate]"
							>
								{percent(limitPercent)}%
							</span>
						</div>
					) : (
						<span className="text-xs text-panel-text-muted">{t("users")}</span>
					)}
				</OverviewCellButton>

				<OverviewCellButton
					label={t("onlineStatus.online")}
					active={selection.online}
					onSelect={() => onSelect({ kind: "online" })}
					className="border-b border-panel-border/70 lg:border-b-0 lg:border-e"
				>
					<div className="flex w-full items-center gap-1.5">
						<span
							aria-hidden="true"
							className="size-2 shrink-0 rounded-full bg-panel-accent"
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
					</div>
					<span
						dir="ltr"
						className={cn(
							"text-[1.625rem] font-bold leading-none tracking-tight rb-tabular tabular-nums sm:text-[1.75rem] [unicode-bidi:isolate]",
							selection.online ? "text-panel-accent" : "text-panel-text",
						)}
					>
						{count(online)}
					</span>
					<span
						dir="ltr"
						className="text-xs text-panel-text-muted rb-tabular tabular-nums [unicode-bidi:isolate]"
					>
						{percent(share(online, denominator))}%
					</span>
				</OverviewCellButton>

				<OverviewCellButton
					label={t("status.active")}
					active={selection.status === "active"}
					onSelect={() => onSelect({ kind: "status", status: "active" })}
					className="border-e border-panel-border/70"
				>
					<div className="flex w-full items-center gap-1.5">
						<span
							aria-hidden="true"
							className={cn(
								"size-2 shrink-0 rounded-full",
								USER_STATUS_TONES.active.dot,
							)}
						/>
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
						className={cn(
							"text-[1.625rem] font-bold leading-none tracking-tight rb-tabular tabular-nums sm:text-[1.75rem] [unicode-bidi:isolate]",
							selection.status === "active"
								? "text-panel-accent"
								: "text-panel-text",
						)}
					>
						{count(active)}
					</span>
					<span
						dir="ltr"
						className="text-xs text-panel-text-muted rb-tabular tabular-nums [unicode-bidi:isolate]"
					>
						{percent(share(active, denominator))}%
					</span>
				</OverviewCellButton>

				<OverviewCellButton
					label={usageLabel ?? t("usersTable.listUsage")}
					active={selection.usage}
					onSelect={() => onSelect({ kind: "usage" })}
				>
					<span className="truncate text-xs font-medium text-panel-text-secondary">
						{usageLabel ?? t("usersTable.listUsage")}
					</span>
					<span
						dir="ltr"
						className={cn(
							"text-[1.625rem] font-bold leading-none tracking-tight rb-tabular tabular-nums sm:text-[1.75rem] [unicode-bidi:isolate]",
							selection.usage ? "text-panel-accent" : "text-panel-text",
						)}
					>
						{usage === null ? "—" : formatBytes(usage)}
					</span>
					<p className="flex items-baseline gap-1 text-xs text-panel-text-muted">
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

			<div className="flex flex-col gap-2.5 border-t border-panel-border/70 bg-panel-elevated/20 px-4 py-3 sm:px-5">
				<div className="flex items-center justify-between gap-3">
					<span className="text-xs font-medium text-panel-text-secondary">
						{t("usersStatusBreakdown")}
					</span>
					<div className="hidden h-1.5 flex-1 overflow-hidden rounded-full bg-panel-elevated sm:flex">
						{STATUS_ORDER.map((key) => {
							const value = breakdown[key] ?? 0;
							if (!value) return null;
							return (
								<span
									key={key}
									className={cn(
										"h-full first:rounded-s-full last:rounded-e-full",
										USER_STATUS_TONES[key].dot,
									)}
									style={{ width: `${share(value, totals || 1)}%` }}
									title={`${t(`status.${key}`)}: ${value}`}
								/>
							);
						})}
					</div>
					<span
						dir="ltr"
						className="text-xs font-semibold text-panel-text-muted rb-tabular tabular-nums [unicode-bidi:isolate]"
					>
						{count(totals)}
					</span>
				</div>

				<div className="flex h-1.5 w-full overflow-hidden rounded-full bg-panel-elevated sm:hidden">
					{STATUS_ORDER.map((key) => {
						const value = breakdown[key] ?? 0;
						if (!value) return null;
						return (
							<span
								key={key}
								className={cn(
									"h-full first:rounded-s-full last:rounded-e-full",
									USER_STATUS_TONES[key].dot,
								)}
								style={{ width: `${share(value, totals || 1)}%` }}
							/>
						);
					})}
				</div>

				<div className="flex flex-wrap items-center gap-1.5">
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
									"inline-flex h-8 cursor-pointer touch-manipulation items-center gap-1.5 rounded-[12px] border px-2.5 text-xs transition-[background-color,border-color,color,transform] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] select-none active:scale-[0.97] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-panel-accent max-md:min-h-11",
									isSelected
										? "border-panel-accent/55 bg-panel-accent/12 text-panel-accent min-[769px]:hover:bg-panel-accent/16"
										: "border-panel-border bg-panel-surface/85 text-panel-text-secondary min-[769px]:hover:border-panel-border-strong min-[769px]:hover:bg-panel-elevated min-[769px]:hover:text-panel-text",
								)}
							>
								<span
									aria-hidden="true"
									className={cn(
										"size-2 shrink-0 rounded-full",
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
