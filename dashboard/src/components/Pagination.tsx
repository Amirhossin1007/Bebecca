import { Button } from "components/ui/button";
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuItem,
	DropdownMenuTrigger,
} from "components/ui/dropdown-menu";
import { useAdminsStore } from "contexts/AdminsContext";
import { useDashboard } from "contexts/DashboardContext";
import { useBreakpointValue } from "hooks/useBreakpointValue";
import { cn } from "lib/cn";
import { Check, ChevronDown, MoveLeft, MoveRight } from "lucide-react";
import { type FC, useMemo } from "react";
import { useTranslation } from "react-i18next";
import {
	setAdminsPerPageLimitSize,
	setUsersPerPageLimitSize,
} from "utils/userPreferenceStorage";

export type PaginationProps = {
	for?: "users" | "admins" | "services";
	total?: number;
	limit?: number;
	offset?: number;
	onPageChange?: (page: number) => void;
	onPageSizeChange?: (pageSize: number) => void;
};

const MINIMAL_PAGE_ITEM_COUNT = 5;
const PAGE_SIZE_OPTIONS = [10, 20, 30, 50, 100];
const latinFormatter = new Intl.NumberFormat("en-US");

function generatePageItems(total: number, current: number, width: number) {
	if (width < MINIMAL_PAGE_ITEM_COUNT) {
		throw new Error(
			`Must allow at least ${MINIMAL_PAGE_ITEM_COUNT} page items`,
		);
	}
	if (width % 2 === 0) {
		throw new Error("Must allow odd number of page items");
	}
	if (total < width) {
		return [...new Array(total).keys()];
	}
	const left = Math.max(
		0,
		Math.min(total - width, current - Math.floor(width / 2)),
	);
	const items: (string | number)[] = new Array(width);
	for (let i = 0; i < width; i += 1) {
		items[i] = i + left;
	}
	if (typeof items[0] === "number" && items[0] > 0) {
		items[0] = 0;
		items[1] = "prev-more";
	}
	if ((items[items.length - 1] as number) < total - 1) {
		items[items.length - 1] = total - 1;
		items[items.length - 2] = "next-more";
	}
	return items;
}

export const Pagination: FC<PaginationProps> = ({
	for: target = "users",
	total: controlledTotal,
	limit: controlledLimit,
	offset: controlledOffset,
	onPageChange,
	onPageSizeChange,
}) => {
	const userFilters = useDashboard((state) => state.filters);
	const onUserFilterChange = useDashboard((state) => state.onFilterChange);
	const usersTotal = useDashboard((state) => state.users.total);

	const adminFilters = useAdminsStore((state) => state.filters);
	const onAdminFilterChange = useAdminsStore((state) => state.onFilterChange);
	const adminsTotal = useAdminsStore((state) => state.total);

	const { t, i18n } = useTranslation();
	const isRTL =
		typeof i18n?.dir === "function" && i18n.dir(i18n.language) === "rtl";

	const storedPagination = useMemo(() => {
		if (target === "admins") {
			return {
				filters: adminFilters,
				total: adminsTotal,
				onFilterChange: onAdminFilterChange,
			};
		}
		return {
			filters: userFilters,
			total: usersTotal,
			onFilterChange: onUserFilterChange,
		};
	}, [
		target,
		adminFilters,
		adminsTotal,
		onAdminFilterChange,
		userFilters,
		usersTotal,
		onUserFilterChange,
	]);

	const isControlled =
		controlledTotal !== undefined &&
		controlledLimit !== undefined &&
		controlledOffset !== undefined;
	const defaultLimit = target === "users" ? 20 : 10;
	const filters = isControlled
		? { limit: controlledLimit ?? defaultLimit, offset: controlledOffset ?? 0 }
		: storedPagination.filters;
	const total = controlledTotal ?? storedPagination.total;

	const perPageNum = Number(filters.limit || defaultLimit);
	const offsetNum = Number(filters.offset || 0);

	const page = Math.floor(offsetNum / perPageNum);
	const noPages = Math.ceil(total / perPageNum);
	const isCompactPagination =
		useBreakpointValue({ base: true, md: false }) ?? false;
	const pages = isCompactPagination ? [] : generatePageItems(noPages, page, 7);

	const rangeStart = total > 0 ? Math.min(offsetNum + 1, total) : 0;
	const rangeEnd = total > 0 ? Math.min(offsetNum + perPageNum, total) : 0;

	const changePage = (nextPage: number) => {
		if (isControlled) {
			onPageChange?.(nextPage);
			return;
		}
		storedPagination.onFilterChange({
			...filters,
			offset: nextPage * perPageNum,
		});
	};

	const handlePageSizeSelect = (next: number) => {
		if (isControlled) {
			onPageSizeChange?.(next);
			return;
		}
		storedPagination.onFilterChange({
			...filters,
			limit: next,
			offset: 0,
		});
		if (target === "users") setUsersPerPageLimitSize(String(next));
		if (target === "admins") setAdminsPerPageLimitSize(String(next));
	};

	const canPrev = useMemo(() => page > 0 && noPages > 0, [page, noPages]);
	const canNext = useMemo(
		() => page + 1 < noPages && noPages > 0,
		[page, noPages],
	);

	const outlineButtonClass =
		"border-panel-border/85 bg-panel-surface text-panel-text-secondary transition-[background-color,border-color,color,transform] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] active:scale-[0.96] min-[769px]:hover:border-panel-border-strong min-[769px]:hover:bg-panel-elevated min-[769px]:hover:text-panel-text";

	return (
		<nav
			aria-label={t("pagination", "Pagination")}
			className="rb-data-table-pagination mt-2 flex w-full max-w-full flex-col items-center justify-between gap-3.5 md:flex-row md:gap-4"
		>
			<div className="order-2 flex w-full flex-wrap items-center justify-center gap-3 md:order-1 md:w-auto md:justify-start">
				<div className="flex min-w-0 flex-row items-center gap-2">
					<DropdownMenu dir={isRTL ? "rtl" : "ltr"}>
						<DropdownMenuTrigger asChild>
							<Button
								size="sm"
								variant="outline"
								className={cn(
									outlineButtonClass,
									"h-9 min-w-[84px] justify-between gap-2 rounded-[12px] px-3 text-panel-text rb-tabular tabular-nums max-md:min-h-11",
								)}
							>
								<span dir="ltr" className="[unicode-bidi:isolate]">
									{perPageNum}
								</span>
								<ChevronDown
									aria-hidden="true"
									className="size-3.5 text-panel-text-muted"
								/>
							</Button>
						</DropdownMenuTrigger>
						<DropdownMenuContent
							align="start"
							collisionPadding={12}
							onCloseAutoFocus={(event) => event.preventDefault()}
							className="z-[1800] min-w-[112px] max-w-[calc(100vw-24px)] overflow-hidden rounded-[16px] border border-panel-border bg-panel-surface p-1.5 shadow-[0_18px_48px_-12px_rgba(0,0,0,0.45)]"
						>
							{PAGE_SIZE_OPTIONS.map((option) => {
								const isSelected = option === perPageNum;
								return (
									<DropdownMenuItem
										key={option}
										onSelect={() => handlePageSizeSelect(option)}
										className={cn(
											"justify-between rounded-[10px] px-2.5 py-2 text-sm rb-tabular tabular-nums",
											isSelected
												? "bg-panel-accent font-semibold text-white min-[769px]:hover:bg-panel-accent-hover min-[769px]:hover:text-white focus:bg-panel-accent-hover focus:text-white"
												: "bg-transparent font-medium text-panel-text min-[769px]:hover:bg-panel-elevated min-[769px]:hover:text-panel-text focus:bg-panel-elevated focus:text-panel-text",
										)}
									>
										<span dir="ltr" className="[unicode-bidi:isolate]">
											{option}
										</span>
										{isSelected ? (
											<Check aria-hidden="true" className="size-3.5" />
										) : null}
									</DropdownMenuItem>
								);
							})}
						</DropdownMenuContent>
					</DropdownMenu>
					<p className="whitespace-nowrap text-xs font-medium text-panel-text-secondary sm:text-[13px]">
						{t("itemsPerPage")}
					</p>
				</div>

				{total > 0 ? (
					<span
						dir="ltr"
						className="inline-flex items-center gap-1 rounded-[10px] border border-panel-border/65 bg-panel-elevated/35 px-2.5 py-1 text-xs font-medium text-panel-text-muted rb-tabular tabular-nums [unicode-bidi:isolate]"
					>
						<span className="font-semibold text-panel-text-secondary">
							{latinFormatter.format(rangeStart)}–{latinFormatter.format(rangeEnd)}
						</span>
						<span>/</span>
						<span>{latinFormatter.format(total)}</span>
					</span>
				) : null}
			</div>

			{noPages > 1 && (
				<div className="order-1 inline-flex w-full max-w-full items-center gap-1.5 md:order-2 md:w-auto">
					<Button
						type="button"
						variant="outline"
						size="sm"
						onClick={() => changePage(page - 1)}
						disabled={!canPrev}
						className={cn(
							outlineButtonClass,
							"h-9 flex-[1_1_0] rounded-[12px] px-2.5 md:flex-[0_0_auto] md:px-3 max-md:min-h-11",
						)}
					>
						{isRTL ? (
							<MoveRight aria-hidden="true" className="size-3.5" />
						) : (
							<MoveLeft aria-hidden="true" className="size-3.5" />
						)}
						<span>{t("previous")}</span>
					</Button>

					{isCompactPagination ? (
						<div className="flex h-9 flex-[0_0_auto] items-center justify-center rounded-[12px] border border-panel-border/80 bg-panel-surface px-3 text-xs font-semibold text-panel-text rb-tabular tabular-nums max-md:min-h-11">
							<span dir="ltr" className="[unicode-bidi:isolate]">
								{page + 1} / {noPages}
							</span>
						</div>
					) : (
						pages.map((pageIndex) =>
							typeof pageIndex === "string" ? (
								<span
									key={pageIndex}
									aria-hidden="true"
									className="inline-flex h-9 min-w-7 items-center justify-center text-xs font-medium text-panel-text-muted select-none"
								>
									…
								</span>
							) : (
								<Button
									type="button"
									size="sm"
									key={pageIndex}
									variant={pageIndex === page ? "default" : "outline"}
									aria-current={pageIndex === page ? "page" : undefined}
									onClick={() => changePage(pageIndex)}
									className={cn(
										"h-9 min-w-9 rounded-[12px] px-2.5 text-xs font-semibold rb-tabular tabular-nums transition-[background-color,border-color,color,transform] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] active:scale-[0.96]",
										pageIndex === page
											? "bg-panel-accent text-white shadow-xs min-[769px]:hover:bg-panel-accent-hover min-[769px]:hover:text-white"
											: outlineButtonClass,
									)}
								>
									<span dir="ltr" className="[unicode-bidi:isolate]">
										{pageIndex + 1}
									</span>
								</Button>
							),
						)
					)}

					<Button
						type="button"
						variant="outline"
						size="sm"
						onClick={() => changePage(page + 1)}
						disabled={!canNext}
						className={cn(
							outlineButtonClass,
							"h-9 flex-[1_1_0] rounded-[12px] px-2.5 md:flex-[0_0_auto] md:px-3 max-md:min-h-11",
						)}
					>
						<span>{t("next")}</span>
						{isRTL ? (
							<MoveLeft aria-hidden="true" className="size-3.5" />
						) : (
							<MoveRight aria-hidden="true" className="size-3.5" />
						)}
					</Button>
				</div>
			)}
		</nav>
	);
};
