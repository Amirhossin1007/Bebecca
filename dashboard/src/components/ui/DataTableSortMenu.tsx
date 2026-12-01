import type { SortingState } from "@tanstack/react-table";
import { Button } from "components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "components/ui/popover";
import {
	Tooltip,
	TooltipContent,
	TooltipTrigger,
} from "components/ui/tooltip";
import { cn } from "lib/cn";
import { ArrowDown, ArrowUp, ArrowUpDown, X } from "lucide-react";
import { createElement, useState } from "react";
import { useTranslation } from "react-i18next";
import type { DataTableColumn, DataTableSortType } from "./DataTable.types";

export type SortOption = {
	id: string;
	label: string;
	type: DataTableSortType;
};

type DataTableSortMenuProps = {
	options: SortOption[];
	sorting: SortingState;
	onSortingChange: (next: SortingState) => void;
	showLabel?: boolean;
	triggerClassName?: string;
};

export const isSortableColumn = <TData,>(column: DataTableColumn<TData>) =>
	column.sortable ?? Boolean(column.accessor || column.sortValue);

const ISO_DATE_PATTERN = /^\d{4}-\d{2}-\d{2}/;

const readSortValue = <TData,>(
	column: DataTableColumn<TData>,
	row: TData,
): unknown => {
	if (column.sortValue) return column.sortValue(row);
	if (typeof column.accessor === "function") return column.accessor(row);
	return column.accessor ? row[column.accessor] : undefined;
};

const detectSortType = <TData,>(
	column: DataTableColumn<TData>,
	rows: TData[],
): DataTableSortType => {
	for (const row of rows.slice(0, 25)) {
		const value = readSortValue(column, row);
		if (value === null || value === undefined || value === "") continue;
		if (typeof value === "boolean") return "boolean";
		if (typeof value === "string")
			return ISO_DATE_PATTERN.test(value) ? "date" : "text";
		return "number";
	}
	return "number";
};

export const buildSortOptions = <TData,>(
	columns: DataTableColumn<TData>[],
	rows: TData[] = [],
): SortOption[] =>
	columns.filter(isSortableColumn).map((column) => {
		const label = [
			column.header,
			column.mobileLabel,
			column.mobileMetaLabel,
		].find(
			(candidate): candidate is string =>
				typeof candidate === "string" && candidate.trim() !== "",
		);
		return {
			id: column.id,
			label: label ?? column.id,
			type: column.sortType ?? detectSortType(column, rows),
		};
	});

export const DataTableSortMenu = ({
	options,
	sorting,
	onSortingChange,
	showLabel = false,
	triggerClassName,
}: DataTableSortMenuProps) => {
	const { t, i18n } = useTranslation();
	const isRTL = i18n.dir(i18n.language) === "rtl";
	const [open, setOpen] = useState(false);
	const activeSort = sorting[0];

	const directionLabels = (type: DataTableSortType): [string, string] => {
		switch (type) {
			case "text":
				return [t("sort.textAsc", "A → Z"), t("sort.textDesc", "Z → A")];
			case "date":
				return [t("sort.dateAsc", "Oldest"), t("sort.dateDesc", "Newest")];
			case "boolean":
				return [t("sort.boolAsc", "Off first"), t("sort.boolDesc", "On first")];
			default:
				return [
					t("sort.numberAsc", "Low → High"),
					t("sort.numberDesc", "High → Low"),
				];
		}
	};

	const applySort = (id: string, desc: boolean) => {
		const isSame = activeSort?.id === id && activeSort.desc === desc;
		onSortingChange(isSame ? [] : [{ id, desc }]);
	};

	const triggerButton = (
		<Button
			aria-label={t("dataTable.sortOptions", "Sort options")}
			variant="outline"
			size={showLabel ? "default" : "icon"}
			className={cn(
				"relative h-9 rounded-[12px] border-panel-border/85 bg-panel-elevated/45 text-panel-text-secondary shadow-xs dark:border-panel-border dark:bg-panel-surface min-[769px]:hover:border-panel-border-strong min-[769px]:hover:bg-panel-elevated min-[769px]:hover:text-panel-text dark:min-[769px]:hover:border-panel-border-strong dark:min-[769px]:hover:bg-panel-elevated dark:min-[769px]:hover:text-panel-text max-md:h-11",
				showLabel
					? "gap-1.5 px-2.5 text-xs font-medium sm:px-3 sm:text-[13px]"
					: "w-9 p-0 max-md:w-11",
				activeSort &&
					"border-panel-accent/45 bg-panel-accent/10 text-panel-accent dark:border-panel-accent/45 dark:bg-panel-accent/14 min-[769px]:hover:border-panel-accent/65 min-[769px]:hover:bg-panel-accent/18 min-[769px]:hover:text-panel-accent-hover dark:min-[769px]:hover:border-panel-accent/65 dark:min-[769px]:hover:bg-panel-accent/22 dark:min-[769px]:hover:text-panel-accent-hover",
				triggerClassName,
			)}
		>
			<ArrowUpDown aria-hidden="true" className="size-3.5 shrink-0" />
			{showLabel ? (
				<span className="truncate max-[399px]:hidden">
					{t("dataTable.sortOptions", "Sort options")}
				</span>
			) : null}
			{activeSort ? (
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
		<Popover open={open} onOpenChange={setOpen}>
			{showLabel ? (
				<PopoverTrigger asChild>{triggerButton}</PopoverTrigger>
			) : (
				<Tooltip open={open ? false : undefined}>
					<TooltipTrigger asChild>
						<PopoverTrigger asChild>{triggerButton}</PopoverTrigger>
					</TooltipTrigger>
					<TooltipContent>
						{t("dataTable.sortOptions", "Sort options")}
					</TooltipContent>
				</Tooltip>
			)}
			<PopoverContent
				dir={isRTL ? "rtl" : "ltr"}
				align="end"
				sideOffset={6}
				collisionPadding={12}
				onCloseAutoFocus={(event) => event.preventDefault()}
				className="z-[2000] flex max-h-[min(var(--radix-popover-content-available-height,calc(100dvh-24px)),calc(100dvh-48px))] w-[308px] max-w-[calc(100vw-24px)] flex-col overflow-hidden rounded-[18px] border border-panel-border bg-panel-surface p-0 text-panel-text shadow-[0_18px_48px_-12px_rgba(0,0,0,0.45)]"
			>
				<div className="shrink-0 border-b border-panel-border/70 px-4 py-3 text-xs font-semibold text-panel-text-secondary">
					{t("sort.title", "Sort by")}
				</div>
				<div className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-2">
					<div className="flex flex-col gap-1">
						{options.map((option) => {
							const [ascLabel, descLabel] = directionLabels(option.type);
							const isActive = activeSort?.id === option.id;
							return (
								<div
									key={option.id}
									className="flex flex-row items-center justify-between gap-2 rounded-[10px] px-2 py-1.5 min-[769px]:hover:bg-panel-elevated"
								>
									<p
										className={cn(
											"min-w-0 truncate text-xs text-panel-text",
											isActive ? "font-semibold" : "font-medium",
										)}
									>
										{option.label}
									</p>
									<div className="flex shrink-0 flex-row items-center gap-1">
										{[false, true].map((desc) => {
											const selected = isActive && activeSort?.desc === desc;
											return (
												<Button
													key={String(desc)}
													aria-pressed={selected}
													onClick={() => applySort(option.id, desc)}
													size="xs"
													className={cn(
														"h-7 rounded-[10px] px-2 text-xs font-medium",
														selected
															? "bg-panel-accent text-white min-[769px]:hover:bg-panel-accent-hover min-[769px]:hover:text-white"
															: "border-panel-border/80 bg-transparent text-panel-text-secondary min-[769px]:hover:bg-panel-elevated min-[769px]:hover:text-panel-text",
													)}
													variant={selected ? "default" : "outline"}
												>
													{createElement(desc ? ArrowDown : ArrowUp, {
														className: "size-3",
														"aria-hidden": true,
													})}
													{desc ? descLabel : ascLabel}
												</Button>
											);
										})}
									</div>
								</div>
							);
						})}
					</div>
					{activeSort ? (
						<Button
							onClick={() => onSortingChange([])}
							variant="ghost"
							size="sm"
							className="mt-2 w-full rounded-[12px] max-md:min-h-11"
						>
							<X aria-hidden="true" className="size-3.5" />
							{t("sort.clear", "Clear sort")}
						</Button>
					) : null}
				</div>
			</PopoverContent>
		</Popover>
	);
};
