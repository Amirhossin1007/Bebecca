import { Button } from "components/ui/button";
import { Checkbox } from "components/ui/checkbox";
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuTrigger,
} from "components/ui/dropdown-menu";
import {
	Tooltip,
	TooltipContent,
	TooltipTrigger,
} from "components/ui/tooltip";
import { cn } from "lib/cn";
import { SlidersHorizontal } from "lucide-react";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import type { DataTableColumn } from "./DataTable.types";

type DataTableColumnMenuProps<TData> = {
	columns: DataTableColumn<TData>[];
	visibility: Record<string, boolean>;
	disabledColumnIds?: Set<string>;
	onChange: (next: Record<string, boolean>) => void;
	showLabel?: boolean;
	triggerClassName?: string;
};

export function DataTableColumnMenu<TData>({
	columns,
	visibility,
	disabledColumnIds,
	onChange,
	showLabel = false,
	triggerClassName,
}: DataTableColumnMenuProps<TData>) {
	const { t, i18n } = useTranslation();
	const isRTL = i18n.dir(i18n.language) === "rtl";
	const [open, setOpen] = useState(false);
	const choosable = columns.filter(
		(column) => !column.id.startsWith("__") && column.menuLabel !== undefined,
	);

	if (choosable.length === 0) return null;

	const visibleCount = choosable.filter(
		(column) =>
			!disabledColumnIds?.has(column.id) && visibility[column.id] !== false,
	).length;
	const hasUserHiddenColumns = choosable.some(
		(column) =>
			!disabledColumnIds?.has(column.id) && visibility[column.id] === false,
	);

	const triggerButton = (
		<Button
			aria-label={t("next.table.toggleColumns")}
			size={showLabel ? "default" : "icon"}
			variant="outline"
			className={cn(
				"relative h-9 rounded-[12px] border-panel-border/85 bg-panel-elevated/45 text-panel-text-secondary shadow-xs dark:border-panel-border dark:bg-panel-surface min-[769px]:hover:border-panel-border-strong min-[769px]:hover:bg-panel-elevated min-[769px]:hover:text-panel-text dark:min-[769px]:hover:border-panel-border-strong dark:min-[769px]:hover:bg-panel-elevated dark:min-[769px]:hover:text-panel-text max-md:h-11",
				showLabel
					? "gap-1.5 px-2.5 text-xs font-medium sm:px-3 sm:text-[13px]"
					: "w-9 p-0 max-md:w-11",
				triggerClassName,
			)}
		>
			<SlidersHorizontal aria-hidden="true" className="size-3.5 shrink-0" />
			{showLabel ? (
				<span className="truncate max-[399px]:hidden">
					{t("next.table.toggleColumns")}
				</span>
			) : null}
			{hasUserHiddenColumns ? (
				<span
					aria-hidden="true"
					className={cn(
						"size-1.5 shrink-0 rounded-full bg-panel-accent",
						!showLabel &&
							"pointer-events-none absolute end-1.5 top-1.5 ring-2 ring-panel-surface",
					)}
				/>
			) : null}
		</Button>
	);

	return (
		<DropdownMenu
			dir={isRTL ? "rtl" : "ltr"}
			modal={false}
			open={open}
			onOpenChange={setOpen}
		>
			{showLabel ? (
				<DropdownMenuTrigger asChild>{triggerButton}</DropdownMenuTrigger>
			) : (
				<Tooltip open={open ? false : undefined}>
					<TooltipTrigger asChild>
						<DropdownMenuTrigger asChild>{triggerButton}</DropdownMenuTrigger>
					</TooltipTrigger>
					<TooltipContent>{t("next.table.toggleColumns")}</TooltipContent>
				</Tooltip>
			)}

			<DropdownMenuContent
				align="end"
				sideOffset={6}
				collisionPadding={12}
				onCloseAutoFocus={(event) => event.preventDefault()}
				className="z-[1800] flex max-h-[min(var(--radix-dropdown-menu-content-available-height,calc(100dvh-24px)),calc(100dvh-48px))] min-w-[228px] max-w-[calc(100vw-24px)] flex-col overflow-hidden rounded-[18px] border border-panel-border bg-panel-surface p-0 text-panel-text shadow-[0_18px_48px_-12px_rgba(0,0,0,0.45)]"
			>
				<div className="shrink-0 border-b border-panel-border/70 px-4 py-3 text-xs font-semibold text-panel-text-secondary">
					<span>{t("next.table.toggleColumns")}</span>
					<span className="ms-1.5 rb-tabular tabular-nums text-panel-text-muted">
						<span dir="ltr" className="inline-block [unicode-bidi:isolate]">
							({visibleCount}/{choosable.length})
						</span>
					</span>
				</div>
				<div className="flex min-h-0 flex-1 flex-col gap-1 overflow-y-auto overscroll-contain p-2">
					{choosable.map((column) => {
						const id = `column-${column.id}`;
						const isUnavailable = Boolean(disabledColumnIds?.has(column.id));
						const checked = !isUnavailable && visibility[column.id] !== false;
						return (
							<label
								key={column.id}
								htmlFor={id}
								aria-disabled={isUnavailable || undefined}
								className={cn(
									"flex min-h-9 max-md:min-h-11 items-center gap-2.5 rounded-[10px] px-2 text-sm text-panel-text transition-colors select-none",
									isUnavailable
										? "cursor-not-allowed opacity-50"
										: "cursor-pointer min-[769px]:hover:bg-panel-elevated",
								)}
							>
								<Checkbox
									id={id}
									checked={checked}
									disabled={isUnavailable}
									onCheckedChange={(nextChecked) => {
										if (isUnavailable) return;
										onChange({
											...visibility,
											[column.id]: nextChecked === true,
										});
									}}
								/>
								<span className="truncate">{column.menuLabel}</span>
							</label>
						);
					})}
				</div>
			</DropdownMenuContent>
		</DropdownMenu>
	);
}
