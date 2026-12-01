import { Button } from "components/ui/button";
import { Input } from "components/ui/input";
import { Spinner } from "components/ui/spinner";
import {
	Tooltip,
	TooltipContent,
	TooltipTrigger,
} from "components/ui/tooltip";
import { cn } from "lib/cn";
import { Search, X } from "lucide-react";
import type { ComponentPropsWithoutRef, FC, ReactNode } from "react";
import { useTranslation } from "react-i18next";
import type { SearchMatchOptions } from "utils/searchMatch";

type SearchInputProps = Omit<ComponentPropsWithoutRef<"input">, "size"> & {
	size?: "xs" | "sm" | "md" | "lg";
	containerProps?: ComponentPropsWithoutRef<"div">;
	loading?: boolean;
	matchOptions: SearchMatchOptions;
	onClear?: () => void;
	onMatchOptionsChange: (options: SearchMatchOptions) => void;
	rightElement?: ReactNode;
};

const matchToggleClass = (active: boolean) =>
	cn(
		"size-7 rounded-[8px] transition-[background-color,color,border-color,box-shadow] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] max-md:size-10",
		active
			? "bg-blue-600/12 text-blue-700 ring-1 ring-inset ring-blue-600/35 dark:bg-blue-500/20 dark:text-blue-400 dark:ring-blue-400/45 min-[769px]:hover:bg-blue-600/22 min-[769px]:hover:text-blue-800 min-[769px]:hover:ring-blue-600/55 dark:min-[769px]:hover:bg-blue-400/30 dark:min-[769px]:hover:text-blue-300 dark:min-[769px]:hover:ring-blue-400/65"
			: "text-panel-text-muted min-[769px]:hover:bg-panel-elevated min-[769px]:hover:text-panel-text dark:min-[769px]:hover:bg-panel-elevated dark:min-[769px]:hover:text-panel-text",
	);

export const SearchInput: FC<SearchInputProps> = ({
	containerProps,
	loading: isLoading,
	matchOptions,
	onClear,
	onMatchOptionsChange,
	rightElement,
	size: _size = "sm",
	value,
	className,
	...inputProps
}) => {
	const { t } = useTranslation();
	const toggle = (key: keyof SearchMatchOptions) =>
		onMatchOptionsChange({ ...matchOptions, [key]: !matchOptions[key] });
	const hasClear = Boolean(onClear && String(value ?? "").length > 0);

	return (
		<div
			{...containerProps}
			className={cn(
				"flex h-9 w-full min-w-0 items-center gap-1.5 rounded-[12px] border border-panel-border/80 bg-panel-main/55 px-2.5 text-panel-text shadow-xs transition-[border-color,background-color,box-shadow] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] dark:bg-panel-main/45 focus-within:border-panel-accent focus-within:bg-panel-main focus-within:ring-[3px] focus-within:ring-panel-accent/15 min-[769px]:hover:border-panel-border-strong max-md:min-h-11",
				containerProps?.className,
				className,
			)}
		>
			<span className="pointer-events-none flex size-4 shrink-0 items-center justify-center text-panel-text-muted">
				{isLoading ? (
					<Spinner className="size-3.5 text-panel-accent" />
				) : (
					<Search aria-hidden="true" className="size-3.5" />
				)}
			</span>
			<Input
				value={value}
				{...inputProps}
				className="h-full min-w-0 flex-1 rounded-none border-0 bg-transparent px-0 py-0 text-sm shadow-none ring-0 focus-visible:border-0 focus-visible:bg-transparent focus-visible:ring-0 max-md:min-h-0 max-md:text-base"
			/>
			<div className="flex shrink-0 items-center gap-0.5">
				{hasClear && (
					<Button
						aria-label={t("clear")}
						onClick={onClear}
						type="button"
						variant="ghost"
						size="icon-xs"
						className="size-7 rounded-[8px] text-panel-text-muted min-[769px]:hover:bg-panel-elevated/80 min-[769px]:hover:text-panel-text max-md:size-10"
					>
						<X aria-hidden="true" className="size-3.5" />
					</Button>
				)}
				<span
					aria-hidden="true"
					className="mx-0.5 h-3.5 w-px shrink-0 bg-panel-border/75"
				/>
				<Tooltip>
					<TooltipTrigger asChild>
						<Button
							aria-label={t("search.matchCase")}
							aria-pressed={matchOptions.matchCase}
							onClick={() => toggle("matchCase")}
							type="button"
							variant="ghost"
							size="icon-xs"
							className={matchToggleClass(matchOptions.matchCase)}
						>
							<span className="text-xs font-semibold">Aa</span>
						</Button>
					</TooltipTrigger>
					<TooltipContent>{t("search.matchCase")}</TooltipContent>
				</Tooltip>
				<Tooltip>
					<TooltipTrigger asChild>
						<Button
							aria-label={t("search.matchWholeWord")}
							aria-pressed={matchOptions.matchWholeWord}
							onClick={() => toggle("matchWholeWord")}
							type="button"
							variant="ghost"
							size="icon-xs"
							className={matchToggleClass(matchOptions.matchWholeWord)}
						>
							<span className="text-xs font-semibold underline">ab</span>
						</Button>
					</TooltipTrigger>
					<TooltipContent>{t("search.matchWholeWord")}</TooltipContent>
				</Tooltip>
				{rightElement}
			</div>
		</div>
	);
};
