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

const OverviewTileButton = ({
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
			"cursor-pointer touch-manipulation rounded-[12px] text-start transition-[background-color,box-shadow,color,transform] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] select-none active:scale-[0.98] min-[769px]:hover:bg-panel-elevated/70 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-panel-accent",
			active &&
				"bg-panel-accent/10 text-panel-accent ring-1 ring-inset ring-panel-accent/40 min-[769px]:hover:bg-panel-accent/15",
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
	const limitPercent = usersLimit
		? Math.min(100, share(total, usersLimit))
		: null;

	return (
		<section
			data-slot="users-overview-band"
			className={cn(
				"grid grid-cols-2 gap-x-4 gap-y-4 p-4 sm:p-5 md:grid-cols-[minmax(0,14rem)_minmax(0,0.9fr)_minmax(0,1.25fr)_minmax(0,13rem)] md:gap-0",
				!bare && "rounded-[20px] border border-panel-border bg-panel-surface",
			)}
			aria-label={t("usersStatusBreakdown")}
		>
			<div className="order-1 col-span-1 flex flex-col justify-between gap-2 md:pe-6">
				<span className="text-xs font-medium text-panel-text-secondary">
					{t("usersTable.total")}
				</span>
				<div className="flex flex-col gap-2">
					<OverviewTileButton
						label={t("usersTable.total")}
						onSelect={() => onSelect({ kind: "all" })}
						className="-m-1.5 inline-flex w-fit items-baseline gap-2 p-1.5"
					>
						<span
							dir="ltr"
							className="text-[1.75rem] font-semibold leading-none tracking-tight text-panel-text rb-tabular tabular-nums [unicode-bidi:isolate]"
						>
							{count(total)}
						</span>
						{usersLimit ? (
							<span
								dir="ltr"
								className="text-xs text-panel-text-muted rb-tabular tabular-nums [unicode-bidi:isolate]"
							>
								/ {count(usersLimit)}
							</span>
						) : null}
					</OverviewTileButton>
					{limitPercent !== null ? (
						<div className="space-y-1.5">
							<div className="h-1.5 overflow-hidden rounded-full bg-panel-elevated">
								<div
									className="h-full rounded-full bg-panel-accent transition-[width] duration-500 ease-[cubic-bezier(0.23,1,0.32,1)]"
									style={{ width: `${limitPercent}%` }}
								/>
							</div>
							<p className="text-start text-xs text-panel-text-muted rb-tabular tabular-nums">
								<span
									dir="ltr"
									className="inline-flex items-baseline gap-1 [unicode-bidi:isolate]"
								>
									<span>{percent(limitPercent)}%</span>
									<span>/</span>
									<span>{count(usersLimit)}</span>
								</span>
							</p>
						</div>
					) : (
						<p className="text-xs text-panel-text-muted">{t("users")}</p>
					)}
				</div>
			</div>

			<div className="order-3 col-span-2 grid grid-cols-2 content-start gap-2 border-t border-panel-border pt-4 md:order-2 md:col-span-1 md:flex md:flex-col md:justify-between md:gap-2 md:border-s md:border-t-0 md:px-5 md:pt-0">
				{[
					{
						key: "online",
						label: t("onlineStatus.online"),
						value: online,
						dotClass: "bg-panel-accent",
						isSelected: selection.online,
						target: { kind: "online" } as const,
					},
					{
						key: "active",
						label: t("status.active"),
						value: active,
						dotClass: USER_STATUS_TONES.active.dot,
						isSelected: selection.status === "active",
						target: { kind: "status", status: "active" } as const,
					},
				].map((row) => (
					<OverviewTileButton
						key={row.key}
						label={row.label}
						active={row.isSelected}
						onSelect={() => onSelect(row.target)}
						className="flex w-full flex-col gap-1.5 px-2.5 py-2"
					>
						<div className="flex items-center gap-1.5">
							<span
								aria-hidden="true"
								className={cn("size-2 shrink-0 rounded-full", row.dotClass)}
							/>
							<span
								className={cn(
									"truncate text-xs font-medium",
									row.isSelected
										? "text-panel-accent"
										: "text-panel-text-secondary",
								)}
							>
								{row.label}
							</span>
						</div>
						<div className="flex items-baseline gap-2">
							<span
								dir="ltr"
								className="text-lg font-semibold leading-none text-panel-text rb-tabular tabular-nums [unicode-bidi:isolate]"
							>
								{count(row.value)}
							</span>
							<span
								dir="ltr"
								className="text-xs text-panel-text-muted rb-tabular tabular-nums [unicode-bidi:isolate]"
							>
								{percent(share(row.value, totals || total || 1))}%
							</span>
						</div>
					</OverviewTileButton>
				))}
			</div>

			<div className="order-4 col-span-2 flex flex-col justify-center gap-2.5 border-t border-panel-border pt-4 md:order-3 md:col-span-1 md:border-s md:border-t-0 md:px-5 md:pt-0">
				<div className="flex items-center justify-between gap-2">
					<span className="text-xs font-medium text-panel-text-secondary">
						{t("usersStatusBreakdown")}
					</span>
					<span
						dir="ltr"
						className="text-xs font-medium text-panel-text-muted rb-tabular tabular-nums [unicode-bidi:isolate]"
					>
						{count(totals)}
					</span>
				</div>
				<div className="flex h-2 w-full gap-px overflow-hidden rounded-full bg-panel-elevated">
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
				<div className="grid grid-cols-2 gap-1">
					{STATUS_ORDER.map((key) => {
						const isSelected = selection.status === key;
						return (
							<OverviewTileButton
								key={key}
								label={t(`status.${key}`)}
								active={isSelected}
								onSelect={() => onSelect({ kind: "status", status: key })}
								className="flex min-h-8 items-center gap-1.5 px-2 py-1 text-xs max-md:min-h-10"
							>
								<span
									aria-hidden="true"
									className={cn(
										"size-2 shrink-0 rounded-full",
										USER_STATUS_TONES[key].dot,
									)}
								/>
								<span
									className={cn(
										"min-w-0 truncate font-medium",
										isSelected
											? "text-panel-accent"
											: "text-panel-text-secondary",
									)}
								>
									{t(`status.${key}`)}
								</span>
								<span
									dir="ltr"
									className="ms-auto shrink-0 font-semibold text-panel-text rb-tabular tabular-nums [unicode-bidi:isolate]"
								>
									{count(breakdown[key] ?? 0)}
								</span>
							</OverviewTileButton>
						);
					})}
				</div>
			</div>

			<div className="order-2 col-span-1 flex flex-col justify-between gap-2 md:order-4 md:col-span-1 md:border-s md:border-panel-border md:ps-6">
				<span className="text-xs font-medium text-panel-text-secondary">
					{usageLabel ?? t("usersTable.listUsage")}
				</span>
				<div className="flex flex-col gap-1.5">
					<OverviewTileButton
						label={usageLabel ?? t("usersTable.listUsage")}
						active={selection.usage}
						onSelect={() => onSelect({ kind: "usage" })}
						className="-m-1.5 inline-flex w-fit p-1.5"
					>
						<span
							dir="ltr"
							className={cn(
								"text-[1.75rem] font-semibold leading-none tracking-tight rb-tabular tabular-nums [unicode-bidi:isolate]",
								selection.usage ? "text-panel-accent" : "text-panel-text",
							)}
						>
							{usage === null ? "—" : formatBytes(usage)}
						</span>
					</OverviewTileButton>
					<p className="flex items-baseline gap-1 text-xs text-panel-text-muted">
						{usage === null || total === 0 ? (
							<span>&nbsp;</span>
						) : (
							<>
								<span
									dir="ltr"
									className="rb-tabular tabular-nums [unicode-bidi:isolate]"
								>
									{formatBytes(Math.round(usage / Math.max(1, total)))}
								</span>
								<span>/</span>
								<span>{t("user")}</span>
							</>
						)}
					</p>
				</div>
			</div>
		</section>
	);
});
