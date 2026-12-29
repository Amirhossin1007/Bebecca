import { Button } from "components/ui/button";
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuItem,
	DropdownMenuTrigger,
} from "components/ui/dropdown-menu";
import {
	handleSpotlightLeave,
	handleSpotlightMove,
	spotlightRef,
} from "components/users/pointerSpotlight";
import { useAdminsStore } from "contexts/AdminsContext";
import { useDashboard } from "contexts/DashboardContext";
import { useBreakpointValue } from "hooks/useBreakpointValue";
import { cn } from "lib/cn";
import {
	Check,
	ChevronDown,
	ChevronLeft,
	ChevronRight,
	LoaderCircle,
	MoreHorizontal,
} from "lucide-react";
import { type FC, useMemo } from "react";
import { useTranslation } from "react-i18next";
import {
	setAdminsPerPageLimitSize,
	setUsersPerPageLimitSize,
} from "utils/userPreferenceStorage";
import {
	formatLocalizedNumber,
	isPersianLanguage,
} from "utils/userFormatting";

export type PaginationProps = {
	for?: "users" | "admins" | "services";
	total?: number;
	limit?: number;
	offset?: number;
	loading?: boolean;
	onPageChange?: (page: number) => void;
	onPageSizeChange?: (pageSize: number) => void;
};

const MINIMAL_PAGE_ITEM_COUNT = 5;
const PAGE_SIZE_OPTIONS = [10, 20, 30, 50, 100];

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
	loading: isLoading = false,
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
	const lang = i18n?.resolvedLanguage || i18n?.language || "en";
	const isFa = isPersianLanguage(lang);
	const numDir = isFa ? "rtl" : "ltr";
	const numericClass = isFa
		? "[font-variant-numeric:normal] [font-feature-settings:normal]"
		: "rb-tabular tabular-nums";
	const formatNum = (val: number, useGrouping = true) =>
		formatLocalizedNumber(val, lang, { useGrouping });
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

	const surfaceControlClass =
		"relative h-9 max-md:h-11 overflow-hidden rounded-[12px] border border-panel-border bg-panel-surface text-panel-text-secondary shadow-[0_1px_2px_rgba(0,0,0,0.04)] transition-[background-color,border-color,color,transform] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)]";

	const innerButtonClass =
		"h-7 max-md:h-9 rounded-[8px] border-0 bg-transparent text-xs font-medium text-panel-text-secondary shadow-none transition-[background-color,color,transform,opacity] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] active:scale-[0.96] min-[769px]:hover:bg-panel-elevated min-[769px]:hover:text-panel-text dark:min-[769px]:hover:bg-panel-elevated dark:min-[769px]:hover:text-panel-text disabled:opacity-35";

	const PrevIcon = isRTL ? ChevronRight : ChevronLeft;
	const NextIcon = isRTL ? ChevronLeft : ChevronRight;

	return (
		<nav
			aria-label={t("pagination", "Pagination")}
			aria-busy={isLoading || undefined}
			className="rb-data-table-pagination mt-2 flex w-full max-w-full flex-col items-center justify-between gap-3 md:flex-row md:gap-4"
		>
			<div className="order-2 flex w-full flex-wrap items-center justify-center gap-2.5 md:order-1 md:w-auto md:justify-start">
				<div className="flex min-w-0 flex-row items-center gap-2">
					<DropdownMenu dir={isRTL ? "rtl" : "ltr"}>
						<DropdownMenuTrigger asChild>
							<Button
								size="sm"
								variant="outline"
								onMouseMove={handleSpotlightMove}
								onMouseLeave={handleSpotlightLeave}
								className={cn(
									surfaceControlClass,
									"min-w-[78px] justify-between gap-2 px-3 text-panel-text active:scale-[0.97] min-[769px]:hover:border-panel-border-strong min-[769px]:hover:bg-panel-elevated/70 dark:bg-panel-surface dark:border-panel-border dark:min-[769px]:hover:bg-panel-elevated/70 dark:min-[769px]:hover:border-panel-border-strong",
									numericClass,
								)}
							>
								<span dir={numDir} className="[unicode-bidi:isolate]">
									{formatNum(perPageNum, false)}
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
											"justify-between rounded-[10px] px-2.5 py-2 text-sm",
											numericClass,
											isSelected
												? "bg-panel-accent font-semibold text-white min-[769px]:hover:bg-panel-accent-hover min-[769px]:hover:text-white focus:bg-panel-accent-hover focus:text-white"
												: "bg-transparent font-medium text-panel-text min-[769px]:hover:bg-panel-elevated min-[769px]:hover:text-panel-text focus:bg-panel-elevated focus:text-panel-text",
										)}
									>
										<span dir={numDir} className="[unicode-bidi:isolate]">
											{formatNum(option, false)}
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
					<div
						ref={spotlightRef}
						className={cn(
							surfaceControlClass,
							"inline-flex items-center gap-2 px-3 text-xs font-medium",
						)}
					>
						<div aria-hidden="true" className="rb-spotlight-overlay" />
						{isLoading ? (
							<LoaderCircle
								aria-hidden="true"
								className="relative z-[1] size-3.5 shrink-0 animate-spin text-panel-accent"
							/>
						) : null}
						<span
							dir={numDir}
							className={cn(
								"relative z-[1] inline-flex items-center gap-1 text-panel-text-muted [unicode-bidi:isolate]",
								numericClass,
							)}
						>
							<span
								dir="ltr"
								className="font-semibold text-panel-text-secondary [unicode-bidi:isolate]"
							>
								{formatNum(rangeStart)}–{formatNum(rangeEnd)}
							</span>
							<span>{isFa ? "از" : "/"}</span>
							<span>{formatNum(total)}</span>
						</span>
					</div>
				) : null}
			</div>

			{noPages > 1 && (
				<div
					ref={spotlightRef}
					className={cn(
						surfaceControlClass,
						"order-1 inline-flex w-full max-w-full items-center gap-0.5 p-1 md:order-2 md:w-auto",
					)}
				>
					<div aria-hidden="true" className="rb-spotlight-overlay" />
					{isLoading ? (
						<div
							aria-hidden="true"
							className="pointer-events-none absolute inset-x-0 bottom-0 z-10 h-[2px] overflow-hidden bg-panel-accent/15"
						>
							<span className="block h-full w-2/5 rounded-full bg-panel-accent animate-rb-progress-indeterminate motion-reduce:animate-none" />
						</div>
					) : null}

					<Button
						type="button"
						variant="ghost"
						size="sm"
						onClick={() => changePage(page - 1)}
						disabled={!canPrev || isLoading}
						className={cn(
							innerButtonClass,
							"relative z-[1] flex-[1_1_0] gap-1 px-2.5 md:flex-[0_0_auto] md:px-2.5",
						)}
					>
						<PrevIcon aria-hidden="true" className="size-3.5 shrink-0" />
						<span>{t("previous")}</span>
					</Button>

					{isCompactPagination ? (
						<div
							className={cn(
								"relative z-[1] flex h-7 max-md:h-9 flex-[0_0_auto] items-center justify-center rounded-[8px] bg-panel-elevated/55 px-3 text-xs font-semibold text-panel-text",
								numericClass,
							)}
						>
							{isLoading ? (
								<LoaderCircle
									aria-hidden="true"
									className="me-1.5 size-3.5 animate-spin text-panel-accent"
								/>
							) : null}
							<span dir={numDir} className="[unicode-bidi:isolate]">
								{formatNum(page + 1, false)} {isFa ? "از" : "/"}{" "}
								{formatNum(noPages, false)}
							</span>
						</div>
					) : (
						<div className="relative z-[1] flex items-center gap-0.5">
							{pages.map((pageIndex) =>
								typeof pageIndex === "string" ? (
									<span
										key={pageIndex}
										aria-hidden="true"
										className="inline-flex h-7 w-7 items-center justify-center text-panel-text-muted select-none"
									>
										<MoreHorizontal className="size-3.5" />
									</span>
								) : (
									<Button
										type="button"
										size="sm"
										key={pageIndex}
										variant={pageIndex === page ? "default" : "ghost"}
										aria-current={pageIndex === page ? "page" : undefined}
										disabled={isLoading && pageIndex !== page}
										onClick={() => changePage(pageIndex)}
										className={cn(
											"h-7 min-w-7 rounded-[8px] px-2 text-xs font-semibold shadow-none transition-[background-color,color,transform,box-shadow] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] active:scale-[0.95]",
											numericClass,
											pageIndex === page
												? "bg-blue-600 text-white shadow-2xs min-[769px]:hover:bg-blue-500 min-[769px]:hover:text-white dark:bg-blue-600 dark:min-[769px]:hover:bg-blue-500 dark:min-[769px]:hover:text-white"
												: "border-0 bg-transparent text-panel-text-secondary min-[769px]:hover:bg-panel-elevated min-[769px]:hover:text-panel-text dark:min-[769px]:hover:bg-panel-elevated dark:min-[769px]:hover:text-panel-text",
										)}
									>
										{isLoading && pageIndex === page ? (
											<LoaderCircle
												aria-hidden="true"
												className="size-3.5 animate-spin text-white"
											/>
										) : (
											<span dir={numDir} className="[unicode-bidi:isolate]">
												{formatNum(pageIndex + 1, false)}
											</span>
										)}
									</Button>
								),
							)}
						</div>
					)}

					<Button
						type="button"
						variant="ghost"
						size="sm"
						onClick={() => changePage(page + 1)}
						disabled={!canNext || isLoading}
						className={cn(
							innerButtonClass,
							"relative z-[1] flex-[1_1_0] gap-1 px-2.5 md:flex-[0_0_auto] md:px-2.5",
						)}
					>
						<span>{t("next")}</span>
						<NextIcon aria-hidden="true" className="size-3.5 shrink-0" />
					</Button>
				</div>
			)}
		</nav>
	);
};
