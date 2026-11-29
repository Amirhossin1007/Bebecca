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
import { Check, ChevronDown, LoaderCircle, RefreshCw } from "lucide-react";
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
		<div className="inline-flex h-9 items-stretch overflow-hidden rounded-[12px] border border-panel-border bg-panel-elevated shadow-xs max-md:h-11">
			<Button
				variant="ghost"
				size="icon"
				onClick={onRefresh}
				disabled={isLoading}
				aria-label={t("refresh")}
				title={t("refresh")}
				className="rounded-none text-panel-text-secondary min-[769px]:hover:bg-panel-surface min-[769px]:hover:text-panel-text max-md:size-11"
			>
				{isLoading ? (
					<LoaderCircle className="size-4 animate-spin" aria-hidden="true" />
				) : (
					<RefreshCw aria-hidden="true" className="size-4" />
				)}
			</Button>
			<span aria-hidden="true" className="my-2 w-px bg-panel-border" />

			<DropdownMenu dir={isRTL ? "rtl" : "ltr"}>
				<DropdownMenuTrigger asChild>
					<Button
						variant="ghost"
						size="icon"
						aria-label={`${t("usersTable.autoRefresh")}: ${intervalLabel}`}
						title={`${t("usersTable.autoRefresh")}: ${intervalLabel}`}
						className="relative rounded-none text-panel-text-secondary focus:outline-none! focus-visible:border-transparent! focus-visible:ring-0! min-[769px]:hover:bg-panel-surface min-[769px]:hover:text-panel-text max-md:size-11"
					>
						<ChevronDown aria-hidden="true" className="size-4" />
						{active ? (
							<span
								aria-hidden="true"
								className="absolute end-1.5 top-1.5 size-1.5 rounded-full bg-panel-accent ring-2 ring-panel-elevated"
							/>
						) : null}
					</Button>
				</DropdownMenuTrigger>
				<DropdownMenuContent
					align="end"
					collisionPadding={12}
					onCloseAutoFocus={(event) => event.preventDefault()}
					className="min-w-52 max-w-[calc(100vw-24px)] rounded-[16px] border-panel-border bg-panel-surface p-1.5"
				>
					<DropdownMenuLabel className="px-2.5 py-1.5 text-xs font-semibold text-panel-text-secondary">
						{t("usersTable.autoRefresh")}
					</DropdownMenuLabel>
					<DropdownMenuSeparator />
					<DropdownMenuItem
						onSelect={() => onIntervalChange(0)}
						className={cn(
							"justify-between rounded-[10px] px-2.5 py-2",
							!active && "bg-panel-accent/10 font-semibold text-panel-accent",
						)}
					>
						<span>{t("usersTable.autoRefreshOff")}</span>
						{!active ? <Check aria-hidden="true" className="size-4" /> : null}
					</DropdownMenuItem>
					{AUTO_REFRESH_INTERVALS.map((value) => {
						const selected = interval === value;
						return (
							<DropdownMenuItem
								key={value}
								onSelect={() => onIntervalChange(value)}
								className={cn(
									"justify-between rounded-[10px] px-2.5 py-2",
									selected &&
										"bg-panel-accent/10 font-semibold text-panel-accent",
								)}
							>
								<span>
									{t("usersTable.autoRefreshEvery", { seconds: value / 1000 })}
								</span>
								{selected ? (
									<Check aria-hidden="true" className="size-4" />
								) : null}
							</DropdownMenuItem>
						);
					})}
				</DropdownMenuContent>
			</DropdownMenu>
		</div>
	);
};
