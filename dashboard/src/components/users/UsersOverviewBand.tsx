import { cn } from "lib/cn";
import { Activity, Database, Users, Wifi } from "lucide-react";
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

type OverviewCardButtonProps = {
	label: string;
	active?: boolean;
	onSelect: () => void;
	icon: ReactNode;
	children: ReactNode;
};

const OverviewCardButton = ({
	label,
	active = false,
	onSelect,
	icon,
	children,
}: OverviewCardButtonProps) => (
	<button
		type="button"
		aria-label={label}
		aria-pressed={active}
		title={label}
		onClick={onSelect}
		className={cn(
			"group relative flex h-full w-full min-w-0 cursor-pointer touch-manipulation flex-col justify-between gap-2 overflow-hidden rounded-[16px] border bg-panel-surface px-3.5 py-3 text-start transition-[background-color,border-color,box-shadow,transform] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] select-none active:scale-[0.985] focus-visible:z-10 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-panel-accent max-md:min-h-[76px] sm:px-4 sm:py-3.5",
			active
				? "border-panel-accent/55 bg-panel-accent/[0.06] shadow-[inset_0_2px_0_0_var(--rb-panel-accent)] min-[769px]:hover:border-panel-accent/70 min-[769px]:hover:bg-panel-accent/[0.09]"
				: "border-panel-border/80 min-[769px]:hover:border-panel-border-strong min-[769px]:hover:bg-panel-elevated/45",
		)}
	>
		<div className="flex w-full min-w-0 items-center justify-between gap-2">
			<span
				className={cn(
					"truncate text-xs font-medium",
					active ? "text-panel-accent" : "text-panel-text-secondary",
				)}
			>
				{label}
			</span>
			<span
				aria-hidden="true"
				className={cn(
					"flex size-6 shrink-0 items-center justify-center rounded-[8px] transition-colors duration-150 [&>svg]:size-3.5",
					active
						? "bg-panel-accent/14 text-panel-accent"
						: "bg-panel-elevated/75 text-panel-text-muted min-[769px]:group-hover:text-panel-text-secondary",
				)}
			>
				{icon}
			</span>
		</div>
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
	const secondaryStatuses: ReadonlyArray<{
		key: Exclude<OverviewStatusKey, "active">;
		dot: string;
	}> = [
		{ key: "expired", dot: "bg-amber-500" },
		{ key: "limited", dot: "bg-rose-500" },
		{ key: "on_hold", dot: "bg-violet-500" },
		{ key: "disabled", dot: "bg-panel-text-muted/70" },
	];

	return (
		<section
			data-slot="users-overview-band"
			className={cn("flex w-full flex-col gap-2", bare && "gap-1.5")}
			aria-label={t("usersStatusBreakdown")}
		>
			<div className="grid w-full grid-cols-2 gap-2.5 sm:gap-3 lg:grid-cols-4">
				<OverviewCardButton
					label={t("usersTable.total")}
					onSelect={() => onSelect({ kind: "all" })}
					icon={<Users />}
				>
					<div className="flex flex-wrap items-baseline gap-x-1.5 gap-y-0.5">
						<span
							dir={numDir}
							className={cn(
								"text-xl font-semibold leading-none text-panel-text sm:text-[1.375rem] [unicode-bidi:isolate]",
								numericClass,
							)}
						>
							{fmtCount(total)}
						</span>
						{usersLimit ? (
							<span
								dir={numDir}
								className={cn(
									"shrink-0 text-xs font-medium text-panel-text-muted [unicode-bidi:isolate]",
									numericClass,
								)}
							>
								{isFa
									? `از ${fmtCount(usersLimit)}`
									: `/ ${fmtCount(usersLimit)}`}
							</span>
						) : null}
					</div>
				</OverviewCardButton>

				<OverviewCardButton
					label={t("onlineStatus.online")}
					active={selection.online}
					onSelect={() => onSelect({ kind: "online" })}
					icon={
						<span className="relative flex items-center justify-center">
							<Wifi className="size-3.5" />
							{online > 0 ? (
								<span className="absolute -end-0.5 -top-0.5 size-1.5 rounded-full bg-green-600 ring-2 ring-panel-surface dark:bg-panel-success" />
							) : null}
						</span>
					}
				>
					<div className="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-1">
						<span
							dir={numDir}
							className={cn(
								"text-xl font-semibold leading-none sm:text-[1.375rem] [unicode-bidi:isolate]",
								numericClass,
								selection.online ? "text-panel-accent" : "text-panel-text",
							)}
						>
							{fmtCount(online)}
						</span>
						<span
							dir="ltr"
							className={cn(
								"shrink-0 rounded-md bg-panel-elevated/80 px-1.5 py-0.5 text-[11px] font-medium leading-none text-panel-text-muted [unicode-bidi:isolate]",
								numericClass,
							)}
						>
							{formatLocalizedSharePercent(online, denominator, locale)}
						</span>
					</div>
				</OverviewCardButton>

				<OverviewCardButton
					label={t("status.active")}
					active={selection.status === "active"}
					onSelect={() => onSelect({ kind: "status", status: "active" })}
					icon={<Activity />}
				>
					<div className="flex flex-wrap items-baseline justify-between gap-x-2 gap-y-1">
						<span
							dir={numDir}
							className={cn(
								"text-xl font-semibold leading-none sm:text-[1.375rem] [unicode-bidi:isolate]",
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
								"shrink-0 rounded-md bg-panel-elevated/80 px-1.5 py-0.5 text-[11px] font-medium leading-none text-panel-text-muted [unicode-bidi:isolate]",
								numericClass,
							)}
						>
							{formatLocalizedSharePercent(active, denominator, locale)}
						</span>
					</div>
				</OverviewCardButton>

				<OverviewCardButton
					label={usageLabel ?? t("usersTable.listUsage")}
					active={selection.usage}
					onSelect={() => onSelect({ kind: "usage" })}
					icon={<Database />}
				>
					<span
						className={cn(
							"truncate text-xl font-semibold leading-none sm:text-[1.375rem]",
							selection.usage ? "text-panel-accent" : "text-panel-text",
						)}
					>
						{usage === null ? (
							"—"
						) : (
							<LocalizedBytesText bytes={usage} decimals={2} lang={locale} />
						)}
					</span>
				</OverviewCardButton>
			</div>

			<div className="flex flex-wrap items-center gap-1.5 px-0.5">
				{secondaryStatuses.map(({ key, dot }) => {
					const count = breakdown[key] ?? 0;
					const isSelected = selection.status === key;
					return (
						<button
							key={key}
							type="button"
							aria-pressed={isSelected}
							onClick={() =>
								onSelect(
									isSelected
										? { kind: "all" }
										: { kind: "status", status: key },
								)
							}
							className={cn(
								"inline-flex h-7 cursor-pointer items-center gap-1.5 rounded-full border px-2.5 text-[11px] font-medium transition-[background-color,border-color,color] duration-150 max-md:min-h-9",
								isSelected
									? "border-panel-accent/55 bg-panel-accent/12 text-panel-accent"
									: "border-panel-border/70 bg-panel-surface/70 text-panel-text-secondary min-[769px]:hover:border-panel-border-strong min-[769px]:hover:text-panel-text",
							)}
						>
							<span
								aria-hidden="true"
								className={cn("size-1.5 shrink-0 rounded-full", dot)}
							/>
							<span>{t(`status.${key}`)}</span>
							<span
								dir={numDir}
								className={cn(
									"font-semibold [unicode-bidi:isolate]",
									isSelected ? "text-panel-accent" : "text-panel-text",
									numericClass,
								)}
							>
								{fmtCount(count)}
							</span>
						</button>
					);
				})}
			</div>
		</section>
	);
});
