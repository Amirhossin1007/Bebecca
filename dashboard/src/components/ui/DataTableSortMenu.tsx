import type { SortingState } from "@tanstack/react-table";
import { Button } from "components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "components/ui/popover";
import { cn } from "lib/cn";
import { ArrowDown, ArrowUp, ArrowUpDown, X } from "lucide-react";
import { createElement } from "react";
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
}: DataTableSortMenuProps) => {
	const { t } = useTranslation();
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

	return (
		<Popover>
			<PopoverTrigger asChild>
				<div className="relative inline-flex shrink-0">
					<Button
						aria-label={t("dataTable.sortOptions", "Sort options")}
						variant="outline"
						size="icon"
						className="size-9 rounded-full p-0 max-md:size-11"
					>
						<ArrowUpDown className="size-4" />
					</Button>
					{activeSort ? (
						<div className="pointer-events-none absolute -end-0.5 -top-0.5 size-2 rounded-full bg-panel-accent" />
					) : null}
				</div>
			</PopoverTrigger>
			<PopoverContent className="z-[2000] w-[300px] rounded-[20px] border-panel-border bg-panel-surface">
				<div className="p-2">
					<p className="px-1 pb-1.5 text-xs font-semibold text-panel-text-muted">
						{t("sort.title", "Sort by")}
					</p>
					<div className="flex flex-col gap-0.5">
						{options.map((option) => {
							const [ascLabel, descLabel] = directionLabels(option.type);
							const isActive = activeSort?.id === option.id;
							return (
								<div
									key={option.id}
									className="flex flex-row items-center justify-between gap-2 rounded-lg px-1.5 py-1 min-[769px]:hover:bg-panel-elevated"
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
														"h-[22px] rounded-full px-2 text-xs font-medium",
														selected &&
															"bg-panel-accent text-white min-[769px]:hover:bg-panel-accent-hover",
													)}
													variant={selected ? "default" : "outline"}
												>
													{createElement(desc ? ArrowDown : ArrowUp, {
														className: "size-3",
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
							size="xs"
							className="mt-2 w-full rounded-[10px]"
						>
							<X className="size-3.5" />
							{t("sort.clear", "Clear sort")}
						</Button>
					) : null}
				</div>
			</PopoverContent>
		</Popover>
	);
};
