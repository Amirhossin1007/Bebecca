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
	const hasExtraTrailing = Boolean(rightElement || isLoading || hasClear);

	return (
		<div
			{...containerProps}
			className={cn(
				"relative flex w-full items-center",
				containerProps?.className,
			)}
		>
			<div className="pointer-events-none absolute inset-y-0 start-0 z-10 flex h-full items-center ps-3 text-panel-text-muted">
				<Search aria-hidden="true" className="size-4" />
			</div>
			<Input
				value={value}
				{...inputProps}
				className={cn(
					"ps-9 max-md:text-base",
					hasExtraTrailing ? "pe-[128px]" : "pe-[76px]",
					className,
				)}
			/>
			<div className="absolute inset-y-0 end-0 z-10 flex h-full w-auto items-center pe-1.5">
				<div className="flex flex-row items-center gap-0.5">
					{isLoading && <Spinner className="size-3.5 text-panel-text-muted" />}
					<Tooltip>
						<TooltipTrigger asChild>
							<Button
								aria-label={t("search.matchCase")}
								aria-pressed={matchOptions.matchCase}
								onClick={() => toggle("matchCase")}
								type="button"
								variant="ghost"
								size="icon-xs"
								className={cn(
									"rounded-[8px]",
									matchOptions.matchCase
										? "bg-panel-accent/15 text-panel-accent"
										: "text-panel-text-muted min-[769px]:hover:bg-panel-elevated min-[769px]:hover:text-panel-text",
								)}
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
								className={cn(
									"rounded-[8px]",
									matchOptions.matchWholeWord
										? "bg-panel-accent/15 text-panel-accent"
										: "text-panel-text-muted min-[769px]:hover:bg-panel-elevated min-[769px]:hover:text-panel-text",
								)}
							>
								<span className="text-xs font-semibold underline">ab</span>
							</Button>
						</TooltipTrigger>
						<TooltipContent>{t("search.matchWholeWord")}</TooltipContent>
					</Tooltip>
					{rightElement}
					{hasClear && (
						<Button
							aria-label={t("clear")}
							onClick={onClear}
							type="button"
							variant="ghost"
							size="icon-xs"
							className="rounded-[8px] text-panel-text-muted min-[769px]:hover:bg-panel-elevated min-[769px]:hover:text-panel-text"
						>
							<X aria-hidden="true" className="size-3.5" />
						</Button>
					)}
				</div>
			</div>
		</div>
	);
};
