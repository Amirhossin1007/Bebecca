import { Button } from "components/ui/button";
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuItem,
	DropdownMenuLabel,
	DropdownMenuSeparator,
	DropdownMenuTrigger,
} from "components/ui/dropdown-menu";
import { cn } from "lib/cn";
import {
	Check,
	ChevronDown,
	LoaderCircle,
	RefreshCw,
	Timer,
	TimerOff,
} from "lucide-react";
import type { FC } from "react";
import { useTranslation } from "react-i18next";

type RefreshSplitButtonProps = {
	onRefresh: () => void;
	loading?: boolean;
	interval: number;
	onIntervalChange: (interval: number) => void;
};

export const AUTO_REFRESH_INTERVALS = [3_000, 5_000, 10_000, 30_000] as const;

export const RefreshSplitButton: FC<RefreshSplitButtonProps> = ({
	onRefresh,
	loading: isLoading,
	interval,
	onIntervalChange,
}) => {
	const { t, i18n } = useTranslation();
	const isRTL = i18n.dir(i18n.language) === "rtl";

	const active = interval > 0;
	const intervalLabel = active
		? t("usersTable.autoRefreshEvery", { seconds: interval / 1000 })
		: t("usersTable.autoRefreshOff");

	return (
		<div className="inline-flex h-9 max-md:h-11 items-stretch overflow-hidden rounded-[12px] border border-panel-border bg-panel-surface shadow-[0_1px_2px_rgba(0,0,0,0.04),inset_0_1px_0_0_rgba(255,255,255,0.06)] transition-[border-color,box-shadow] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] min-[769px]:hover:border-panel-border-strong">
			<Button
				variant="ghost"
				size="icon"
				onClick={onRefresh}
				disabled={isLoading}
				aria-label={t("refresh")}
				title={t("refresh")}
				className="h-full w-9 rounded-none px-0 text-panel-text-secondary min-[769px]:hover:bg-panel-elevated/70 min-[769px]:hover:text-panel-text max-md:w-11"
			>
				{isLoading ? (
					<LoaderCircle
						className="size-3.5 animate-spin text-panel-accent"
						aria-hidden="true"
					/>
				) : (
					<RefreshCw aria-hidden="true" className="size-3.5" />
				)}
			</Button>
			<span
				aria-hidden="true"
				className="my-2 w-px shrink-0 bg-panel-border/75"
			/>

			<DropdownMenu dir={isRTL ? "rtl" : "ltr"} modal={false}>
				<DropdownMenuTrigger asChild>
					<Button
						variant="ghost"
						size="sm"
						aria-label={`${t("usersTable.autoRefresh")}: ${intervalLabel}`}
						title={`${t("usersTable.autoRefresh")}: ${intervalLabel}`}
						className={cn(
							"h-full gap-1.5 rounded-none px-2.5 transition-[background-color,color] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] max-md:min-h-11 max-md:px-3",
							active
								? "bg-panel-accent/10 text-panel-accent min-[769px]:hover:bg-panel-accent/16 min-[769px]:hover:text-panel-accent-hover dark:bg-panel-accent/14 dark:min-[769px]:hover:bg-panel-accent/22 dark:min-[769px]:hover:text-panel-accent-hover"
								: "text-panel-text-secondary min-[769px]:hover:bg-panel-elevated/70 min-[769px]:hover:text-panel-text dark:min-[769px]:hover:bg-panel-elevated/70 dark:min-[769px]:hover:text-panel-text",
						)}
					>
						{active ? (
							<Timer
								aria-hidden="true"
								className="size-3.5 text-current transition-colors"
							/>
						) : (
							<TimerOff
								aria-hidden="true"
								className="size-3.5 text-panel-text-muted transition-colors"
							/>
						)}
						<ChevronDown
							aria-hidden="true"
							className={cn(
								"size-3 transition-colors",
								active ? "text-current opacity-80" : "text-panel-text-muted",
							)}
						/>
					</Button>
				</DropdownMenuTrigger>
				<DropdownMenuContent
					align="end"
					collisionPadding={12}
					onCloseAutoFocus={(event) => event.preventDefault()}
					className="min-w-52 max-w-[calc(100vw-24px)] rounded-[16px] border border-panel-border bg-panel-surface p-1.5 text-panel-text shadow-[0_18px_48px_-12px_rgba(0,0,0,0.45)]"
				>
					<DropdownMenuLabel className="px-2.5 py-1.5 text-xs font-semibold text-panel-text-secondary">
						{t("usersTable.autoRefresh")}
					</DropdownMenuLabel>
					<DropdownMenuSeparator className="my-1 bg-panel-border/75" />
					<DropdownMenuItem
						onSelect={() => onIntervalChange(0)}
						className={cn(
							"min-h-8.5 justify-between rounded-[10px] px-2.5 py-1.5 text-[13px]",
							!active && "bg-panel-accent/10 font-semibold text-panel-accent",
						)}
					>
						<span>{t("usersTable.autoRefreshOff")}</span>
						{!active ? <Check aria-hidden="true" className="size-3.5" /> : null}
					</DropdownMenuItem>
					{AUTO_REFRESH_INTERVALS.map((value) => {
						const selected = interval === value;
						return (
							<DropdownMenuItem
								key={value}
								onSelect={() => onIntervalChange(value)}
								className={cn(
									"min-h-8.5 justify-between rounded-[10px] px-2.5 py-1.5 text-[13px]",
									selected &&
										"bg-panel-accent/10 font-semibold text-panel-accent",
								)}
							>
								<span>
									{t("usersTable.autoRefreshEvery", { seconds: value / 1000 })}
								</span>
								{selected ? (
									<Check aria-hidden="true" className="size-3.5" />
								) : null}
							</DropdownMenuItem>
						);
					})}
				</DropdownMenuContent>
			</DropdownMenu>
		</div>
	);
};
