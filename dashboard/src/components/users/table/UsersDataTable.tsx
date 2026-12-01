import {
	type ColumnDef,
	flexRender,
	getCoreRowModel,
	type Row,
	type RowSelectionState,
	type SortingState,
	useReactTable,
} from "@tanstack/react-table";
import type {
	DataTableColumn,
	DataTableRowAction,
} from "components/ui";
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
import {
	computeUnavailableUserColumnIds,
	fitUserColumnsToWidth,
} from "./userColumnLayout";
import { useExpandPresence } from "./ExpandReveal";
import { bindTableRowSpotlight } from "../pointerSpotlight";
import { UserMobileCard } from "./UserMobileCard";
import { toMenuItems } from "./UserRowActionButtons";

type BreakpointKey = "base" | "sm" | "md" | "lg" | "xl";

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
		value[breakpoint] ?? value.xl ?? value.lg ?? value.md ?? value.sm ?? value.base,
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
	isExpanded: boolean;
	tableColumns: ColumnDef<UserListItem, unknown>[];
	activeBreakpoint: BreakpointKey;
	visibleColumnCount: number;
	containerWidth: number;
	hiddenDesktopColumnIds: Set<string>;
	isCompactActions: boolean;
	onToggleExpand: (username: string) => void;
	onRowContextMenu: (
		event: ReactMouseEvent<HTMLTableRowElement>,
		user: UserListItem,
	) => void;
	renderExpandedRow: (
		user: UserListItem,
		hiddenColumnIds: Set<string>,
		compactActions: boolean,
	) => ReactNode;
};

const UsersDesktopRow = memo<UsersDesktopRowProps>(
	({
		row,
		user,
		isSelected,
		isExpanded,
		activeBreakpoint,
		visibleColumnCount,
		containerWidth,
		hiddenDesktopColumnIds,
		isCompactActions,
		onToggleExpand,
		onRowContextMenu,
		renderExpandedRow,
	}) => {
		const {
			mounted: expandedMounted,
			revealed: expandedRevealed,
			revealRef,
			handleTransitionEnd,
		} = useExpandPresence(isExpanded);

		return (
			<Fragment>
				<TableRow
					data-state={isSelected ? "selected" : undefined}
					data-expanded={isExpanded ? "true" : undefined}
					onClick={() => onToggleExpand(user.username)}
					onContextMenu={(event) => onRowContextMenu(event, user)}
					className={cn(
						"rb-spotlight-row cursor-pointer border-b border-panel-border transition-colors duration-150 last:border-b-0 min-[769px]:hover:bg-panel-row-hover",
						isSelected &&
							"bg-panel-accent/[0.06] min-[769px]:hover:bg-panel-accent/[0.09]",
						(isExpanded || expandedMounted) &&
							"border-b-0 bg-panel-elevated/35",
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
									"px-2.5 py-3 align-middle text-[13px] text-panel-text xl:px-3",
									cellAlignClass,
									isSelect && "px-2 text-center",
									isActions && "text-end",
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

				{expandedMounted && (
					<TableRow
						className={cn(
							"border-panel-border bg-panel-surface last:border-b-0 min-[769px]:hover:bg-panel-surface",
							expandedRevealed ? "border-b" : "border-b-0",
						)}
					>
						<TableCell
							colSpan={visibleColumnCount}
							className="p-0 whitespace-normal"
						>
							<div
								className="sticky start-0 w-full max-w-full"
								style={
									containerWidth > 0
										? {
												width: `${containerWidth}px`,
											}
										: undefined
								}
							>
								<div
									ref={revealRef}
									inert={!isExpanded || undefined}
									onTransitionEnd={(event) => {
										if (event.propertyName === "grid-template-rows") {
											handleTransitionEnd(event.target === event.currentTarget);
										}
									}}
									className={cn(
										"grid overflow-hidden transition-[grid-template-rows] duration-[240ms] ease-[cubic-bezier(0.23,1,0.32,1)] motion-reduce:transition-none",
										expandedRevealed ? "grid-rows-[1fr]" : "grid-rows-[0fr]",
									)}
								>
									<div className="min-h-0 overflow-hidden">
										<div
											className={cn(
												"transition-transform duration-[240ms] ease-[cubic-bezier(0.23,1,0.32,1)] motion-reduce:transition-none",
												expandedRevealed ? "translate-y-0" : "-translate-y-1.5",
											)}
										>
											{renderExpandedRow(
												user,
												hiddenDesktopColumnIds,
												isCompactActions,
											)}
										</div>
									</div>
								</div>
							</div>
						</TableCell>
					</TableRow>
				)}
			</Fragment>
		);
	},
	(prev, next) =>
		prev.user === next.user &&
		prev.isSelected === next.isSelected &&
		prev.isExpanded === next.isExpanded &&
		prev.tableColumns === next.tableColumns &&
		prev.activeBreakpoint === next.activeBreakpoint &&
		prev.visibleColumnCount === next.visibleColumnCount &&
		prev.containerWidth === next.containerWidth &&
		prev.hiddenDesktopColumnIds === next.hiddenDesktopColumnIds &&
		prev.isCompactActions === next.isCompactActions &&
		prev.onToggleExpand === next.onToggleExpand &&
		prev.onRowContextMenu === next.onRowContextMenu &&
		prev.renderExpandedRow === next.renderExpandedRow,
);

type UsersDataTableProps = {
	users: UserListItem[];
	columns: DataTableColumn<UserListItem>[];
	columnVisibility: Record<string, boolean>;
	loading: boolean;
	loadingRows?: number;
	compactRowActions?: boolean;
	pageSignature?: string;
	pageDirection?: "next" | "prev" | "jump";
	selectedUsernames: string[];
	onSelectionChange: (usernames: string[]) => void;
	expandedUsername: string | null;
	onToggleExpand: (username: string) => void;
	sorting: SortingState;
	onSortingChange?: (sorting: SortingState) => void;
	getUserRowActions: (user: UserListItem) => DataTableRowAction<UserListItem>[];
	renderRowActions: (user: UserListItem, compact: boolean) => ReactNode;
	renderExpandedRow: (
		user: UserListItem,
		hiddenColumnIds: Set<string>,
		compactActions: boolean,
	) => ReactNode;
	canEditUser: (user: UserListItem) => boolean;
	canDeleteUser: (user: UserListItem) => boolean;
	onEditUser: (user: UserListItem) => void;
	onDeleteUser: (user: UserListItem) => Promise<void>;
	onRequestDeleteUser?: (user: UserListItem) => void;
	onOpenQr: (links: string[], subLink: string, username: string) => void;
	linkTemplates?: Record<string, string[]>;
	canViewTraffic: boolean;
	emptyState: ReactNode;
	isRTL: boolean;
	onUnavailableColumnsChange?: (ids: Set<string>) => void;
};

export const UsersDataTable: FC<UsersDataTableProps> = ({
	users,
	columns,
	columnVisibility,
	loading,
	loadingRows = 5,
	compactRowActions = false,
	pageSignature = "0:20",
	pageDirection = "jump",
	selectedUsernames,
	onSelectionChange,
	expandedUsername,
	onToggleExpand,
	sorting,
	onSortingChange,
	getUserRowActions,
	renderRowActions,
	renderExpandedRow,
	canEditUser,
	canDeleteUser,
	onEditUser,
	onDeleteUser,
	onRequestDeleteUser,
	onOpenQr,
	linkTemplates,
	canViewTraffic,
	emptyState,
	isRTL,
	onUnavailableColumnsChange,
}) => {
	const { t } = useTranslation();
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
		const detachSpotlight = bindTableRowSpotlight(element, "tr.rb-spotlight-row");
		const measure = () => {
			const nextWidth =
				element.clientWidth || Math.round(element.getBoundingClientRect().width);
			if (nextWidth > 0) setContainerWidth(nextWidth);
		};
		measure();
		if (typeof ResizeObserver === "undefined") return detachSpotlight;
		const observer = new ResizeObserver(measure);
		observer.observe(element);
		return () => {
			observer.disconnect();
			detachSpotlight();
		};
	}, [isDesktop]);

	const handleRowContextMenu = useCallback(
		(event: ReactMouseEvent<HTMLTableRowElement>, user: UserListItem) => {
			if (getUserRowActions(user).length === 0) return;
			event.preventDefault();
			setContextMenu({
				user,
				x: event.clientX,
				y: event.clientY,
			});
		},
		[getUserRowActions],
	);

	const contextMenuGroups = useMemo(
		() =>
			contextMenu
				? groupRowActions(
						orderRowActions(
							toMenuItems(getUserRowActions(contextMenu.user), contextMenu.user),
						),
					)
				: [],
		[contextMenu, getUserRowActions],
	);

	const effectiveWidth =
		containerWidth > 0 ? containerWidth : DEFAULT_VIEWPORT_WIDTH[activeBreakpoint];
	const isCompactActions = compactRowActions || effectiveWidth < 740;
	const actionsWidthPx = isCompactActions ? 56 : 228;

	useEffect(() => {
		if (users.length === 0) return;
		const onKeyDown = (event: KeyboardEvent) => {
			if (!(event.ctrlKey || event.metaKey)) return;
			if (event.key.toLowerCase() !== "a") return;
			if (isEditableTarget(event.target) || hasOpenDialog()) return;
			event.preventDefault();
			onSelectionChange(users.map((user) => user.username));
		};
		window.addEventListener("keydown", onKeyDown);
		return () => window.removeEventListener("keydown", onKeyDown);
	}, [onSelectionChange, users]);

	const activeColumns = useMemo(
		() => columns.filter((column) => columnVisibility[column.id] !== false),
		[columns, columnVisibility],
	);

	const visibleDesktopColumns = useMemo(
		() =>
			fitUserColumnsToWidth(
				columns,
				columnVisibility,
				effectiveWidth,
				44 + actionsWidthPx,
			),
		[actionsWidthPx, columnVisibility, columns, effectiveWidth],
	);

	const unavailableColumnIds = useMemo(
		() =>
			computeUnavailableUserColumnIds(
				columns,
				columnVisibility,
				effectiveWidth,
				44 + actionsWidthPx,
				isDesktop,
			),
		[actionsWidthPx, columnVisibility, columns, effectiveWidth, isDesktop],
	);

	useEffect(() => {
		onUnavailableColumnsChange?.(unavailableColumnIds);
	}, [onUnavailableColumnsChange, unavailableColumnIds]);

	const hiddenDesktopColumnIds = useMemo(() => {
		const visibleIds = new Set(visibleDesktopColumns.map((col) => col.id));
		return new Set(
			columns
				.filter((col) => !visibleIds.has(col.id))
				.map((col) => col.id),
		);
	}, [columns, visibleDesktopColumns]);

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
						onCheckedChange={(checked) =>
							row.toggleSelected(checked === true)
						}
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
					<SlidersHorizontal aria-hidden="true" className="size-3.5" />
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
			onSelectionChangeRef.current(
				current.filter((name) => name !== username),
			);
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
		onSortingChange([]);
	};

	const showLoadingState = loading && users.length === 0;
	const settledPageSignatureRef = useRef(pageSignature);
	const prevUsersRef = useRef(users);
	const [pageTransitionKey, setPageTransitionKey] = useState(0);
	const [activeEnterDirection, setActiveEnterDirection] = useState<
		"next" | "prev" | "jump"
	>("jump");

	useEffect(() => {
		const usersChanged = prevUsersRef.current !== users;
		prevUsersRef.current = users;
		if (settledPageSignatureRef.current === pageSignature) return;
		if (!loading || usersChanged) {
			settledPageSignatureRef.current = pageSignature;
			setActiveEnterDirection(pageDirection);
			setPageTransitionKey((current) => current + 1);
		}
	}, [loading, pageDirection, pageSignature, users]);

	const isPageSwitching =
		loading &&
		users.length > 0 &&
		settledPageSignatureRef.current !== pageSignature;

	const enterAnimationClass =
		pageTransitionKey === 0
			? undefined
			: cn(
					activeEnterDirection === "next"
						? isRTL
							? "animate-rb-page-prev"
							: "animate-rb-page-next"
						: activeEnterDirection === "prev"
							? isRTL
								? "animate-rb-page-next"
								: "animate-rb-page-prev"
							: "animate-rb-fade-in",
					"motion-reduce:animate-none",
				);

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
						<span className="flex size-9 items-center justify-center">
							<Checkbox
								checked={
									allMobileSelected ||
									(someMobileSelected ? "indeterminate" : false)
								}
								onCheckedChange={(checked) =>
									onSelectionChange(
										checked === true ? users.map((user) => user.username) : [],
									)
								}
								aria-label={t("selectAll")}
							/>
						</span>
						<span>{t("selectAll")}</span>
					</label>
					{selectedUsernames.length > 0 ? (
						<span className="text-xs font-semibold text-panel-accent rb-tabular tabular-nums">
							{t("usersTable.selectedCount", {
								count: selectedUsernames.length,
							})}
						</span>
					) : null}
				</div>

				<div
					key={pageTransitionKey}
					className={cn(
						"flex flex-col gap-2.5 transition-opacity duration-200",
						isPageSwitching && "pointer-events-none opacity-[0.58]",
						enterAnimationClass,
					)}
				>
					{users.map((user) => (
						<UserMobileCard
							key={user.username}
							user={user}
							columns={activeColumns}
							selected={selectedSet.has(user.username)}
							expanded={expandedUsername === user.username}
							canViewTraffic={canViewTraffic}
							linkTemplates={linkTemplates}
							getRowActions={getUserRowActions}
							canEdit={canEditUser(user)}
							canDelete={canDeleteUser(user)}
							onSelectChange={handleMobileSelectChange}
							onToggleExpand={onToggleExpand}
							onEdit={onEditUser}
							onDelete={onDeleteUser}
							onRequestDelete={onRequestDeleteUser}
							onOpenQr={onOpenQr}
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
			<Table
				aria-label={t("users")}
				dir={isRTL ? "rtl" : "ltr"}
				className="relative z-[1] w-full table-auto"
			>
				<TableHeader>
					{table.getHeaderGroups().map((headerGroup) => (
						<TableRow
							key={headerGroup.id}
							className="border-b border-panel-border bg-panel-elevated/60 min-[769px]:hover:bg-panel-elevated/60"
						>
							{headerGroup.headers.map((header) => {
								const config = header.column.columnDef.meta as
									| DataTableColumn<UserListItem>
									| undefined;
								const isSelect = header.column.id === "__select";
								const isActions = header.column.id === "__actions";
								const sorted = sorting.find((s) => s.id === header.column.id);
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
											"h-11 px-2.5 text-xs font-semibold text-panel-text-secondary xl:px-3",
											alignClass,
											isSelect && "px-2 text-center",
											isActions && "text-end",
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
												{sorted ? (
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
					key={pageTransitionKey}
					className={cn(
						"transition-opacity duration-200",
						isPageSwitching && "pointer-events-none opacity-[0.55]",
						!showLoadingState && enterAnimationClass,
					)}
				>
					{showLoadingState
						? Array.from({ length: loadingRows }, (_, rowIndex) => (
								<TableRow
									key={`skeleton-row-${rowIndex + 1}`}
									className="border-b border-panel-border last:border-b-0 min-[769px]:hover:bg-transparent"
								>
									{Array.from({ length: visibleColumnCount }, (_, cellIndex) => (
										<TableCell
											key={`skeleton-cell-${rowIndex + 1}-${cellIndex + 1}`}
											className="px-2.5 py-3.5 xl:px-3"
										>
											<Skeleton className="h-4 w-full rounded-md" />
										</TableCell>
									))}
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
										isExpanded={expandedUsername === user.username}
										tableColumns={tableColumns}
										activeBreakpoint={activeBreakpoint}
										visibleColumnCount={visibleColumnCount}
										containerWidth={containerWidth}
										hiddenDesktopColumnIds={hiddenDesktopColumnIds}
										isCompactActions={isCompactActions}
										onToggleExpand={onToggleExpand}
										onRowContextMenu={handleRowContextMenu}
										renderExpandedRow={renderExpandedRow}
									/>
								);
							})}
				</TableBody>
			</Table>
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
								{group.map((action) => (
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
								))}
							</Fragment>
						))}
					</DropdownMenuContent>
				</DropdownMenu>
			) : null}
		</div>
	);
};
