import {
	type ColumnDef,
	flexRender,
	getCoreRowModel,
	type Row,
	type RowSelectionState,
	type SortingState,
	useReactTable,
} from "@tanstack/react-table";
import type { DataTableColumn, RowActionItem } from "components/ui";
import {
	groupRowActions,
	orderRowActions,
} from "components/ui/DataTableRowActions";
import { Checkbox } from "components/ui/checkbox";
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuItem,
	DropdownMenuSeparator,
	DropdownMenuSub,
	DropdownMenuSubContent,
	DropdownMenuSubTrigger,
	DropdownMenuTrigger,
} from "components/ui/dropdown-menu";
import { Skeleton } from "components/ui/skeleton";
import {
	Table,
	TableBody,
	TableCell,
	TableHead,
	TableHeader,
	TableRow,
} from "components/ui/table";
import { useBreakpointValue } from "hooks/useBreakpointValue";
import { cn } from "lib/cn";
import {
	ArrowDown,
	ArrowUp,
	ArrowUpDown,
	SlidersHorizontal,
} from "lucide-react";
import {
	type CSSProperties,
	type FC,
	Fragment,
	type MouseEvent as ReactMouseEvent,
	memo,
	type ReactNode,
	useCallback,
	useEffect,
	useMemo,
	useRef,
	useState,
} from "react";
import { useTranslation } from "react-i18next";
import type { UserListItem } from "types/User";
import { formatLocalizedNumber, isPersianLanguage } from "utils/userFormatting";
import { UserMobileCard } from "./UserMobileCard";
import { USER_MENU_SECTION_PRIORITY } from "./UserRowActionButtons";
import type { UserViewFieldId } from "./userViewPreferences";

type BreakpointKey = "base" | "sm" | "md" | "lg" | "xl";

const EMPTY_USERS: UserListItem[] = [];
const EMPTY_COLUMNS: DataTableColumn<UserListItem>[] = [];
const EMPTY_STRING_ARRAY: string[] = [];
const EMPTY_SORTING: SortingState = [];

const BREAKPOINT_ORDER: Record<BreakpointKey, number> = {
	base: 0,
	sm: 1,
	md: 2,
	lg: 3,
	xl: 4,
};

const DEFAULT_VIEWPORT_WIDTH: Record<BreakpointKey, number> = {
	base: 360,
	sm: 640,
	md: 760,
	lg: 980,
	xl: 1240,
};

const formatSize = (value?: string | number) => {
	if (value === undefined) return undefined;
	return typeof value === "number" ? `${value}px` : value;
};

const resolveResponsiveSize = (
	value: DataTableColumn<UserListItem>["width"],
	breakpoint: BreakpointKey,
) => {
	if (value === undefined) return undefined;
	if (typeof value !== "object") return formatSize(value);
	return formatSize(
		value[breakpoint] ??
			value.xl ??
			value.lg ??
			value.md ??
			value.sm ??
			value.base,
	);
};

const getColumnValue = (
	row: UserListItem,
	column: DataTableColumn<UserListItem>,
) => {
	if (column.sortValue) return column.sortValue(row);
	if (typeof column.accessor === "function") return column.accessor(row);
	if (column.accessor) return row[column.accessor];
	return undefined;
};

const isEditableTarget = (target: EventTarget | null) => {
	if (!(target instanceof HTMLElement)) return false;
	return Boolean(
		target.closest("input, textarea, select, [contenteditable='true']"),
	);
};

const hasOpenDialog = () =>
	Boolean(
		document.querySelector(
			'[role="dialog"][data-state="open"], [role="alertdialog"][data-state="open"]',
		),
	);

type UsersDesktopRowProps = {
	row: Row<UserListItem>;
	user: UserListItem;
	isSelected: boolean;
	isInspected: boolean;
	tableColumns: ColumnDef<UserListItem, unknown>[];
	activeBreakpoint: BreakpointKey;
	onRowContextMenu: (
		event: ReactMouseEvent<HTMLTableRowElement>,
		user: UserListItem,
	) => void;
};

const ROW_BG_SURFACE = "bg-panel-surface";
const ROW_BG_HOVER =
	"min-[769px]:hover:bg-[color-mix(in_srgb,var(--rb-panel-elevated)_48%,var(--rb-panel-surface))]";
const ROW_BG_EXPANDED =
	"has-aria-expanded:bg-[color-mix(in_srgb,var(--rb-panel-elevated)_48%,var(--rb-panel-surface))]";
const ROW_BG_SELECTED =
	"bg-[color-mix(in_srgb,var(--rb-panel-accent)_7%,var(--rb-panel-surface))] min-[769px]:hover:bg-[color-mix(in_srgb,var(--rb-panel-accent)_10%,var(--rb-panel-surface))] has-aria-expanded:bg-[color-mix(in_srgb,var(--rb-panel-accent)_10%,var(--rb-panel-surface))]";
const ROW_BG_INSPECTED =
	"bg-[color-mix(in_srgb,var(--rb-panel-accent)_9%,var(--rb-panel-surface))]";
const CELL_BG_HOVER =
	"min-[769px]:group-hover/row:bg-[color-mix(in_srgb,var(--rb-panel-elevated)_48%,var(--rb-panel-surface))]";
const CELL_BG_EXPANDED =
	"group-has-aria-expanded/row:bg-[color-mix(in_srgb,var(--rb-panel-elevated)_48%,var(--rb-panel-surface))]";
const CELL_BG_SELECTED =
	"bg-[color-mix(in_srgb,var(--rb-panel-accent)_7%,var(--rb-panel-surface))] min-[769px]:group-hover/row:bg-[color-mix(in_srgb,var(--rb-panel-accent)_10%,var(--rb-panel-surface))] group-has-aria-expanded/row:bg-[color-mix(in_srgb,var(--rb-panel-accent)_10%,var(--rb-panel-surface))]";
const CELL_BG_INSPECTED =
	"bg-[color-mix(in_srgb,var(--rb-panel-accent)_9%,var(--rb-panel-surface))]";

const UsersDesktopRow = memo<UsersDesktopRowProps>(
	({
		row,
		user,
		isSelected,
		isInspected,
		activeBreakpoint,
		onRowContextMenu,
	}) => (
		<TableRow
			unstyled
			aria-current={isInspected ? "true" : undefined}
			data-state={isSelected ? "selected" : undefined}
			data-inspected={isInspected ? "true" : undefined}
			onContextMenu={(event) => onRowContextMenu(event, user)}
			className={cn(
				"group/row border-b border-panel-border/60 transition-[background-color] duration-100 last:border-b-0",
				isSelected
					? ROW_BG_SELECTED
					: isInspected
						? ROW_BG_INSPECTED
						: cn(ROW_BG_SURFACE, ROW_BG_HOVER, ROW_BG_EXPANDED),
			)}
		>
			{row.getVisibleCells().map((cell) => {
				const isSelect = cell.column.id === "__select";
				const isActions = cell.column.id === "__actions";
				const config = cell.column.columnDef.meta as
					| DataTableColumn<UserListItem>
					| undefined;
				const cellAlignClass =
					config?.cellAlign === "center"
						? "text-center"
						: config?.cellAlign === "end"
							? "text-end"
							: "text-start";
				const cellMaxWidth = resolveResponsiveSize(
					config?.maxWidth ?? config?.maxSize,
					activeBreakpoint,
				);
				return (
					<TableCell
						key={cell.id}
						style={cellMaxWidth ? { maxWidth: cellMaxWidth } : undefined}
						className={cn(
							"px-2 py-2.5 align-middle text-[13px] text-panel-text",
							cellAlignClass,
							isSelect && "px-1.5 text-center",
							isActions &&
								cn(
									"sticky end-0 z-10 px-1.5 text-end transition-[background-color] duration-100",
									isSelected
										? CELL_BG_SELECTED
										: isInspected
											? CELL_BG_INSPECTED
											: cn(ROW_BG_SURFACE, CELL_BG_HOVER, CELL_BG_EXPANDED),
								),
							config?.multiline && "whitespace-normal",
						)}
					>
						<div className="min-w-0 max-w-full">
							{flexRender(cell.column.columnDef.cell, cell.getContext())}
						</div>
					</TableCell>
				);
			})}
		</TableRow>
	),
	(prev, next) =>
		prev.user === next.user &&
		prev.isSelected === next.isSelected &&
		prev.isInspected === next.isInspected &&
		prev.tableColumns === next.tableColumns &&
		prev.activeBreakpoint === next.activeBreakpoint &&
		prev.onRowContextMenu === next.onRowContextMenu,
);

type UsersDataTableProps = {
	users: UserListItem[];
	columns: DataTableColumn<UserListItem>[];
	activeOptionalFieldIds: UserViewFieldId[];
	mobileExpandedFields: UserViewFieldId[];
	isCustomMode: boolean;
	loading: boolean;
	loadingRows?: number;
	compactRowActions?: boolean;
	pageSignature?: string;
	pageDirection?: "next" | "prev" | "jump";
	selectedUsernames: string[];
	onSelectionChange: (usernames: string[]) => void;
	inspectedUsername: string | null;
	onInspectUser: (user: UserListItem) => void;
	sorting: SortingState;
	onSortingChange?: (sorting: SortingState) => void;
	getUserMenuItems: (user: UserListItem) => RowActionItem[];
	renderRowActions: (user: UserListItem, compact: boolean) => ReactNode;
	canViewTraffic: boolean;
	emptyState: ReactNode;
	isRTL: boolean;
};

export const UsersDataTable: FC<UsersDataTableProps> = ({
	users = EMPTY_USERS,
	columns = EMPTY_COLUMNS,
	activeOptionalFieldIds,
	mobileExpandedFields,
	isCustomMode,
	loading = false,
	loadingRows = 5,
	compactRowActions = false,
	pageSignature = "0:20",
	pageDirection: _pageDirection = "jump",
	selectedUsernames = EMPTY_STRING_ARRAY,
	onSelectionChange,
	inspectedUsername,
	onInspectUser,
	sorting = EMPTY_SORTING,
	onSortingChange,
	getUserMenuItems,
	renderRowActions,
	canViewTraffic,
	emptyState,
	isRTL,
}) => {
	const { t, i18n } = useTranslation();
	const lang = i18n.resolvedLanguage || i18n.language || "en";
	const isFa = isPersianLanguage(lang);
	const activeBreakpoint =
		useBreakpointValue<BreakpointKey>({
			base: "base",
			sm: "sm",
			md: "md",
			lg: "lg",
			xl: "lg",
			"2xl": "xl",
		}) ?? "base";
	const isDesktop = BREAKPOINT_ORDER[activeBreakpoint] >= BREAKPOINT_ORDER.md;
	const containerRef = useRef<HTMLDivElement>(null);
	const [containerWidth, setContainerWidth] = useState(0);
	const [contextMenu, setContextMenu] = useState<{
		user: UserListItem;
		x: number;
		y: number;
	} | null>(null);

	useEffect(() => {
		if (!isDesktop) {
			setContextMenu(null);
			return undefined;
		}
		const element = containerRef.current;
		if (!element) return undefined;
		const measure = () => {
			const nextWidth =
				element.clientWidth ||
				Math.round(element.getBoundingClientRect().width);
			if (nextWidth > 0) setContainerWidth(nextWidth);
		};
		measure();
		if (typeof ResizeObserver === "undefined") return undefined;
		const observer = new ResizeObserver(measure);
		observer.observe(element);
		return () => observer.disconnect();
	}, [isDesktop]);

	const handleRowContextMenu = useCallback(
		(event: ReactMouseEvent<HTMLTableRowElement>, user: UserListItem) => {
			if (getUserMenuItems(user).length === 0) return;
			event.preventDefault();
			setContextMenu({
				user,
				x: event.clientX,
				y: event.clientY,
			});
		},
		[getUserMenuItems],
	);

	const contextMenuGroups = useMemo(
		() =>
			contextMenu
				? groupRowActions(
						orderRowActions(
							getUserMenuItems(contextMenu.user),
							USER_MENU_SECTION_PRIORITY,
						),
					)
				: [],
		[contextMenu, getUserMenuItems],
	);

	const effectiveWidth =
		containerWidth > 0
			? containerWidth
			: DEFAULT_VIEWPORT_WIDTH[activeBreakpoint];
	const isCompactActions = compactRowActions || effectiveWidth < 920;
	const actionsWidthPx = isCompactActions ? 48 : 184;

	useEffect(() => {
		if (users.length === 0) return;
		const onKeyDown = (event: KeyboardEvent) => {
			if (event.defaultPrevented) return;
			if (!(event.ctrlKey || event.metaKey)) return;
			if (event.key.toLowerCase() !== "a") return;
			if (isEditableTarget(event.target) || hasOpenDialog()) return;
			if (isDesktop && containerRef.current?.offsetParent === null) return;
			event.preventDefault();
			onSelectionChange(users.map((user) => user.username));
		};
		window.addEventListener("keydown", onKeyDown);
		return () => window.removeEventListener("keydown", onKeyDown);
	}, [isDesktop, onSelectionChange, users]);

	const visibleDesktopColumns = useMemo(() => {
		const byId = new Map(columns.map((column) => [column.id, column]));
		const coreIds = canViewTraffic
			? ["username", "status", "used_traffic"]
			: ["username", "status"];
		const orderedIds = [...coreIds, ...activeOptionalFieldIds];
		const result: DataTableColumn<UserListItem>[] = [];
		for (const id of orderedIds) {
			const column = byId.get(id);
			if (column) result.push(column);
		}
		return result;
	}, [activeOptionalFieldIds, canViewTraffic, columns]);

	const rowSelection = useMemo<RowSelectionState>(
		() =>
			selectedUsernames.reduce<RowSelectionState>((acc, username) => {
				acc[username] = true;
				return acc;
			}, {}),
		[selectedUsernames],
	);

	const tableColumns = useMemo<ColumnDef<UserListItem, unknown>[]>(() => {
		const dataCols: ColumnDef<UserListItem, unknown>[] =
			visibleDesktopColumns.map((column) => ({
				id: column.id,
				header: () => column.header,
				accessorFn: (row) => getColumnValue(row, column),
				cell: ({ row }) => {
					const user = row.original;
					const rendered = column.cell
						? column.cell(user)
						: String(getColumnValue(user, column) ?? "–");
					const rawValue = getColumnValue(user, column);
					const tooltipText =
						typeof rawValue === "string" || typeof rawValue === "number"
							? String(rawValue)
							: "";
					const cellBody = (
						<div
							title={
								column.tooltip && tooltipText.trim() ? tooltipText : undefined
							}
							className="min-w-0 max-w-full overflow-hidden"
						>
							{rendered}
						</div>
					);
					return cellBody;
				},
				enableSorting: Boolean(column.sortable),
				meta: column,
			}));

		dataCols.unshift({
			id: "__select",
			header: ({ table }) => (
				<div className="flex items-center justify-center">
					<Checkbox
						checked={
							table.getIsAllRowsSelected() ||
							(table.getIsSomeRowsSelected() ? "indeterminate" : false)
						}
						onCheckedChange={(checked) =>
							table.toggleAllRowsSelected(checked === true)
						}
						aria-label={t("selectAll")}
					/>
				</div>
			),
			cell: ({ row }) => (
				<div className="flex items-center justify-center">
					<Checkbox
						checked={row.getIsSelected()}
						onCheckedChange={(checked) => row.toggleSelected(checked === true)}
						onClick={(event) => event.stopPropagation()}
						aria-label={t("selectRow")}
					/>
				</div>
			),
			enableSorting: false,
		});

		dataCols.push({
			id: "__actions",
			header: () => (
				<div className="flex w-full items-center justify-end text-panel-text-muted">
					<span className="inline-flex size-8 items-center justify-center">
						<SlidersHorizontal aria-hidden="true" className="size-3.5" />
					</span>
					<span className="sr-only">{t("actions")}</span>
				</div>
			),
			cell: ({ row }) => renderRowActions(row.original, isCompactActions),
			enableSorting: false,
		});

		return dataCols;
	}, [isCompactActions, renderRowActions, t, visibleDesktopColumns]);

	const table = useReactTable({
		data: users,
		columns: tableColumns,
		getRowId: (user) => user.username,
		state: {
			rowSelection,
			sorting,
		},
		enableRowSelection: true,
		manualSorting: true,
		onRowSelectionChange: (updater) => {
			const next =
				typeof updater === "function" ? updater(rowSelection) : updater;
			onSelectionChange(Object.keys(next).filter((id) => next[id]));
		},
		onSortingChange: (updater) => {
			if (!onSortingChange) return;
			const next = typeof updater === "function" ? updater(sorting) : updater;
			onSortingChange(next);
		},
		getCoreRowModel: getCoreRowModel(),
	});

	const selectedUsernamesRef = useRef(selectedUsernames);
	selectedUsernamesRef.current = selectedUsernames;
	const onSelectionChangeRef = useRef(onSelectionChange);
	onSelectionChangeRef.current = onSelectionChange;

	const handleMobileSelectChange = useCallback(
		(username: string, checked: boolean) => {
			const current = selectedUsernamesRef.current;
			if (checked) {
				if (current.includes(username)) return;
				onSelectionChangeRef.current([...current, username]);
				return;
			}
			onSelectionChangeRef.current(current.filter((name) => name !== username));
		},
		[],
	);

	const toggleSortColumn = (columnId: string) => {
		if (!onSortingChange) return;
		const current = sorting.find((item) => item.id === columnId);
		if (!current) {
			onSortingChange([{ id: columnId, desc: true }]);
			return;
		}
		if (current.desc) {
			onSortingChange([{ id: columnId, desc: false }]);
			return;
		}
		onSortingChange(EMPTY_SORTING);
	};

	const showLoadingState = loading && users.length === 0;
	const settledPageSignatureRef = useRef(pageSignature);
	const prevUsersRef = useRef(users);

	useEffect(() => {
		const usersChanged = prevUsersRef.current !== users;
		prevUsersRef.current = users;
		if (settledPageSignatureRef.current === pageSignature) return;
		if (!loading || usersChanged) {
			settledPageSignatureRef.current = pageSignature;
		}
	}, [loading, pageSignature, users]);

	const isPageSwitching =
		loading &&
		users.length > 0 &&
		settledPageSignatureRef.current !== pageSignature;

	const rows = table.getRowModel().rows;
	const visibleColumnCount = table.getVisibleFlatColumns().length || 1;
	const selectedSet = useMemo(
		() => new Set(selectedUsernames),
		[selectedUsernames],
	);
	const allMobileSelected =
		users.length > 0 && users.every((user) => selectedSet.has(user.username));
	const someMobileSelected =
		!allMobileSelected && users.some((user) => selectedSet.has(user.username));

	if (!isDesktop) {
		if (showLoadingState) {
			return (
				<div className="flex flex-col gap-3">
					{Array.from({ length: loadingRows }, (_, idx) => (
						<div
							key={`mobile-skeleton-${idx + 1}`}
							className="flex flex-col gap-3 rounded-[20px] border border-panel-border bg-panel-surface p-4"
						>
							<div className="flex items-center justify-between gap-3">
								<Skeleton className="h-4 w-32 rounded-md" />
								<Skeleton className="h-4 w-24 rounded-md" />
							</div>
							<Skeleton className="h-3 w-20 rounded-md" />
						</div>
					))}
				</div>
			);
		}

		if (users.length === 0) {
			return <>{emptyState}</>;
		}

		return (
			<div className="flex flex-col gap-2.5">
				{isPageSwitching ? (
					<div
						aria-hidden="true"
						className="h-[2px] w-full overflow-hidden rounded-full bg-panel-accent/15"
					>
						<span className="block h-full w-2/5 rounded-full bg-panel-accent animate-rb-progress-indeterminate motion-reduce:animate-none" />
					</div>
				) : null}

				<div className="flex items-center justify-between px-1.5">
					<label className="flex cursor-pointer touch-manipulation items-center gap-2 text-xs font-medium text-panel-text-secondary select-none">
						<span className="flex size-11 items-center justify-center">
							<Checkbox
								checked={
									allMobileSelected ||
									(someMobileSelected ? "indeterminate" : false)
								}
								onCheckedChange={(checked) =>
									onSelectionChange(
										checked === true
											? users.map((user) => user.username)
											: EMPTY_STRING_ARRAY,
									)
								}
								aria-label={t("selectAll")}
							/>
						</span>
						<span>{t("selectAll")}</span>
					</label>
					{selectedUsernames.length > 0 ? (
						<span
							className={cn(
								"text-xs font-semibold text-panel-accent",
								isFa
									? "[font-variant-numeric:normal] [font-feature-settings:normal]"
									: "rb-tabular tabular-nums",
							)}
						>
							{t("usersTable.selectedCount", {
								count: formatLocalizedNumber(selectedUsernames.length, lang, {
									useGrouping: false,
								}),
							})}
						</span>
					) : null}
				</div>

				<div
					className={cn(
						"flex flex-col gap-2 transition-opacity duration-150",
						isPageSwitching && "pointer-events-none opacity-60",
					)}
				>
					{users.map((user) => (
						<UserMobileCard
							key={user.username}
							user={user}
							selected={selectedSet.has(user.username)}
							inspected={inspectedUsername === user.username}
							canViewTraffic={canViewTraffic}
							mobileExpandedFields={mobileExpandedFields}
							getMenuItems={getUserMenuItems}
							onSelectChange={handleMobileSelectChange}
							onInspect={onInspectUser}
						/>
					))}
				</div>

				{isPageSwitching ? (
					<div
						aria-hidden="true"
						className="h-[2px] w-full overflow-hidden rounded-full bg-panel-accent/15"
					>
						<span className="block h-full w-2/5 rounded-full bg-panel-accent animate-rb-progress-indeterminate motion-reduce:animate-none" />
					</div>
				) : null}
			</div>
		);
	}

	if (!showLoadingState && users.length === 0) {
		return <>{emptyState}</>;
	}

	const actionsWidth = `${actionsWidthPx}px`;

	return (
		<div
			ref={containerRef}
			className="relative overflow-hidden rounded-[20px] border border-panel-border bg-panel-surface"
		>
			{isPageSwitching ? (
				<div
					aria-hidden="true"
					className="pointer-events-none absolute inset-x-0 top-0 z-20 h-[2px] overflow-hidden bg-panel-accent/15"
				>
					<span className="block h-full w-2/5 rounded-full bg-panel-accent animate-rb-progress-indeterminate motion-reduce:animate-none" />
				</div>
			) : null}
			<div
				className={cn(
					"w-full",
					isCustomMode
						? "overflow-x-auto"
						: "overflow-x-auto xl:overflow-x-visible",
				)}
			>
				<Table
					aria-label={t("users")}
					dir={isRTL ? "rtl" : "ltr"}
					className="relative z-[1] w-full table-auto"
				>
					<TableHeader>
						{table.getHeaderGroups().map((headerGroup) => (
							<TableRow
								unstyled
								key={headerGroup.id}
								className="border-b border-panel-border/70 bg-[color-mix(in_srgb,var(--rb-panel-elevated)_35%,var(--rb-panel-surface))]"
							>
								{headerGroup.headers.map((header) => {
									const config = header.column.columnDef.meta as
										| DataTableColumn<UserListItem>
										| undefined;
									const isSelect = header.column.id === "__select";
									const isActions = header.column.id === "__actions";
									const isDefaultCreatedSort =
										sorting.length === 1 &&
										sorting[0].id === "created_at" &&
										sorting[0].desc;
									const sorted = sorting.find((s) => s.id === header.column.id);
									const showActiveSortArrow = Boolean(
										sorted &&
											!(
												isDefaultCreatedSort &&
												header.column.id === "created_at"
											),
									);
									const canSort = Boolean(config?.sortable && onSortingChange);
									const alignClass =
										config?.headerAlign === "center"
											? "text-center"
											: config?.headerAlign === "end"
												? "text-end"
												: "text-start";

									const widthStyle: CSSProperties = isSelect
										? { width: "44px" }
										: isActions
											? { width: actionsWidth }
											: {
													minWidth: resolveResponsiveSize(
														config?.minWidth ?? config?.minSize,
														activeBreakpoint,
													),
													maxWidth: resolveResponsiveSize(
														config?.maxWidth ?? config?.maxSize,
														activeBreakpoint,
													),
												};

									return (
										<TableHead
											key={header.id}
											style={widthStyle}
											aria-sort={
												sorted
													? sorted.desc
														? "descending"
														: "ascending"
													: canSort
														? "none"
														: undefined
											}
											className={cn(
												"h-10 px-2 text-[11.5px] font-medium text-panel-text-muted",
												alignClass,
												isSelect && "px-1.5 text-center",
												isActions &&
													"sticky end-0 z-20 bg-[color-mix(in_srgb,var(--rb-panel-elevated)_35%,var(--rb-panel-surface))] px-1.5 text-end",
											)}
										>
											{canSort ? (
												<button
													type="button"
													onClick={() => toggleSortColumn(header.column.id)}
													className={cn(
														"group/sort inline-flex w-full cursor-pointer items-center gap-1 rounded-md py-1 text-start transition-colors min-[769px]:hover:text-panel-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-panel-accent",
														config?.headerAlign === "center"
															? "justify-center"
															: config?.headerAlign === "end"
																? "justify-end"
																: "justify-start",
													)}
												>
													<span className="truncate">
														{flexRender(
															header.column.columnDef.header,
															header.getContext(),
														)}
													</span>
													{showActiveSortArrow && sorted ? (
														sorted.desc ? (
															<ArrowDown
																aria-hidden="true"
																className="size-3.5 shrink-0 text-panel-accent"
															/>
														) : (
															<ArrowUp
																aria-hidden="true"
																className="size-3.5 shrink-0 text-panel-accent"
															/>
														)
													) : (
														<ArrowUpDown
															aria-hidden="true"
															className="size-3 shrink-0 opacity-0 transition-opacity duration-150 min-[769px]:group-hover/sort:opacity-70 group-focus-visible/sort:opacity-70"
														/>
													)}
												</button>
											) : (
												<span className="block truncate">
													{flexRender(
														header.column.columnDef.header,
														header.getContext(),
													)}
												</span>
											)}
										</TableHead>
									);
								})}
							</TableRow>
						))}
					</TableHeader>

					<TableBody
						className={cn(
							"transition-opacity duration-150",
							isPageSwitching && "pointer-events-none opacity-60",
						)}
					>
						{showLoadingState
							? Array.from({ length: loadingRows }, (_, rowIndex) => (
									<TableRow
										unstyled
										key={`skeleton-row-${rowIndex + 1}`}
										className="border-b border-panel-border bg-panel-surface last:border-b-0"
									>
										{Array.from(
											{ length: visibleColumnCount },
											(_, cellIndex) => (
												<TableCell
													key={`skeleton-cell-${rowIndex + 1}-${cellIndex + 1}`}
													className="px-2.5 py-3.5 xl:px-3"
												>
													<Skeleton className="h-4 w-full rounded-md" />
												</TableCell>
											),
										)}
									</TableRow>
								))
							: rows.map((row) => {
									const user = row.original;
									return (
										<UsersDesktopRow
											key={row.id}
											row={row}
											user={user}
											isSelected={row.getIsSelected()}
											isInspected={inspectedUsername === user.username}
											tableColumns={tableColumns}
											activeBreakpoint={activeBreakpoint}
											onRowContextMenu={handleRowContextMenu}
										/>
									);
								})}
					</TableBody>
				</Table>
			</div>
			{isPageSwitching ? (
				<div
					aria-hidden="true"
					className="pointer-events-none absolute inset-x-0 bottom-0 z-20 h-[2px] overflow-hidden bg-panel-accent/15"
				>
					<span className="block h-full w-2/5 rounded-full bg-panel-accent animate-rb-progress-indeterminate motion-reduce:animate-none" />
				</div>
			) : null}
			{contextMenu ? (
				<DropdownMenu
					dir={isRTL ? "rtl" : "ltr"}
					modal={false}
					open
					onOpenChange={(next) => {
						if (!next) setContextMenu(null);
					}}
				>
					<DropdownMenuTrigger asChild>
						<span
							aria-hidden="true"
							className="pointer-events-none fixed size-0"
							style={{ left: contextMenu.x, top: contextMenu.y }}
						/>
					</DropdownMenuTrigger>
					<DropdownMenuContent
						data-users-context-menu=""
						align="start"
						sideOffset={2}
						collisionPadding={12}
						onCloseAutoFocus={(event) => event.preventDefault()}
						onFocusOutside={(event) => {
							const target = event.target as HTMLElement | null;
							if (!target || target === document.body) {
								event.preventDefault();
							}
						}}
						onClick={(event) => event.stopPropagation()}
						className="z-[2500] max-h-[min(var(--radix-dropdown-menu-content-available-height,calc(100dvh-24px)),calc(100dvh-24px))] w-max min-w-[min(224px,calc(100vw-24px))] max-w-[calc(100vw-24px)] overflow-x-hidden overflow-y-auto overscroll-contain rounded-[16px] border border-panel-border bg-panel-surface p-1.5 text-panel-text shadow-[0_18px_48px_-12px_rgba(0,0,0,0.45)]"
					>
						{contextMenuGroups.map((group, groupIndex) => (
							<Fragment key={group.map((item) => item.id).join("-")}>
								{groupIndex > 0 ? (
									<DropdownMenuSeparator className="my-1 bg-panel-border/75" />
								) : null}
								{group.map((action) =>
									action.renderSubContent ? (
										<DropdownMenuSub key={action.id}>
											<DropdownMenuSubTrigger className="min-h-9 gap-2.5 rounded-[10px] px-2.5 py-1.5 text-[13px] font-medium max-md:min-h-11 max-md:text-sm [&>svg]:size-4 [&>svg]:shrink-0">
												{action.icon}
												<span className="truncate">{action.label}</span>
											</DropdownMenuSubTrigger>
											<DropdownMenuSubContent
												collisionPadding={{
													top: 12,
													right: 12,
													bottom:
														typeof window !== "undefined" &&
														window.innerWidth <= 768
															? 96
															: 12,
													left: 12,
												}}
												className="max-h-[min(var(--radix-dropdown-menu-content-available-height,calc(100dvh-24px)),calc(100dvh-24px))] w-max min-w-[220px] max-w-[calc(100vw-24px)] overflow-x-hidden overflow-y-auto overscroll-contain rounded-[16px] border border-panel-border bg-panel-surface p-1.5 text-panel-text shadow-[0_18px_48px_-12px_rgba(0,0,0,0.45)]"
											>
												{action.renderSubContent(() => setContextMenu(null))}
											</DropdownMenuSubContent>
										</DropdownMenuSub>
									) : (
										<DropdownMenuItem
											key={action.id}
											disabled={action.disabled}
											onSelect={(event) => {
												event.stopPropagation();
												setContextMenu(null);
												action.onClick?.();
											}}
											className={cn(
												"min-h-9 gap-2.5 rounded-[10px] px-2.5 py-1.5 text-[13px] font-medium transition-[background-color,color,transform] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] active:scale-[0.99] max-md:min-h-11 max-md:text-sm [&>svg]:size-4 [&>svg]:shrink-0",
												action.isDanger &&
													"text-red-700 focus:bg-panel-danger/12 focus:text-red-700 dark:text-red-400 dark:focus:text-red-400",
											)}
										>
											{action.icon}
											<span className="truncate">{action.label}</span>
										</DropdownMenuItem>
									),
								)}
							</Fragment>
						))}
					</DropdownMenuContent>
				</DropdownMenu>
			) : null}
		</div>
	);
};
