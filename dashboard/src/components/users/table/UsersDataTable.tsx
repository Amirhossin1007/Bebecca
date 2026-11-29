import {
	type ColumnDef,
	flexRender,
	getCoreRowModel,
	type RowSelectionState,
	type SortingState,
	useReactTable,
} from "@tanstack/react-table";
import { AppleEmojiText } from "components/common/AppleEmojiText";
import type {
	DataTableColumn,
	DataTableRowAction,
} from "components/ui";
import { orderRowActions } from "components/ui/DataTableRowActions";
import { Checkbox } from "components/ui/checkbox";
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuItem,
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
import {
	Tooltip,
	TooltipContent,
	TooltipTrigger,
} from "components/ui/tooltip";
import { useBreakpointValue } from "hooks/useBreakpointValue";
import { cn } from "lib/cn";
import { ArrowDown, ArrowUp, SlidersHorizontal } from "lucide-react";
import {
	type CSSProperties,
	type FC,
	Fragment,
	type MouseEvent as ReactMouseEvent,
	type ReactNode,
	useCallback,
	useEffect,
	useMemo,
	useRef,
	useState,
} from "react";
import { useTranslation } from "react-i18next";
import type { UserListItem } from "types/User";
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

const COLUMN_FIT_WIDTHS: Record<string, number> = {
	online: 92,
	username: 170,
	id: 84,
	status: 120,
	service: 126,
	group: 112,
	tags: 168,
	used_traffic: 196,
	speed: 122,
	remaining_traffic: 128,
	lifetime_used_traffic: 118,
	expire: 124,
};

const ESSENTIAL_COLUMN_IDS = new Set(["username", "used_traffic", "expire"]);

const OPTIONAL_FIT_ORDER = [
	"status",
	"online",
	"service",
	"remaining_traffic",
	"speed",
	"lifetime_used_traffic",
	"id",
	"group",
	"tags",
];

const fitColumnsToWidth = (
	columns: DataTableColumn<UserListItem>[],
	availableWidth: number,
	reservedWidth: number,
) => {
	const desktopEligible = columns.filter(
		(column) => column.desktopVisible !== false,
	);
	let remaining = Math.max(availableWidth - reservedWidth, 0);
	const fitted = new Set<string>();

	for (const column of desktopEligible) {
		if (ESSENTIAL_COLUMN_IDS.has(column.id)) {
			fitted.add(column.id);
			remaining -= COLUMN_FIT_WIDTHS[column.id] ?? 120;
		}
	}

	const byId = new Map(desktopEligible.map((column) => [column.id, column]));
	for (const columnId of OPTIONAL_FIT_ORDER) {
		if (!byId.has(columnId)) continue;
		const fitWidth = COLUMN_FIT_WIDTHS[columnId] ?? 120;
		if (remaining >= fitWidth) {
			fitted.add(columnId);
			remaining -= fitWidth;
		}
	}

	for (const column of desktopEligible) {
		if (fitted.has(column.id)) continue;
		if (OPTIONAL_FIT_ORDER.includes(column.id)) continue;
		const fitWidth = COLUMN_FIT_WIDTHS[column.id] ?? 120;
		if (remaining >= fitWidth) {
			fitted.add(column.id);
			remaining -= fitWidth;
		}
	}

	return desktopEligible.filter((column) => fitted.has(column.id));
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

type UsersDataTableProps = {
	users: UserListItem[];
	columns: DataTableColumn<UserListItem>[];
	columnVisibility: Record<string, boolean>;
	loading: boolean;
	loadingRows?: number;
	compactRowActions?: boolean;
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
	) => ReactNode;
	canEditUser: (user: UserListItem) => boolean;
	canDeleteUser: (user: UserListItem) => boolean;
	onEditUser: (user: UserListItem) => void;
	onDeleteUser: (user: UserListItem) => Promise<void>;
	onOpenQr: (links: string[], subLink: string, username: string) => void;
	linkTemplates?: Record<string, string[]>;
	canViewTraffic: boolean;
	emptyState: ReactNode;
	isRTL: boolean;
};

export const UsersDataTable: FC<UsersDataTableProps> = ({
	users,
	columns,
	columnVisibility,
	loading,
	loadingRows = 5,
	compactRowActions = false,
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
	onOpenQr,
	linkTemplates,
	canViewTraffic,
	emptyState,
	isRTL,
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

	useEffect(() => {
		if (!isDesktop) return undefined;
		const element = containerRef.current;
		if (!element) return undefined;
		const measure = () => {
			const nextWidth = Math.round(element.getBoundingClientRect().width);
			if (nextWidth > 0) setContainerWidth(nextWidth);
		};
		measure();
		if (typeof ResizeObserver === "undefined") return undefined;
		const observer = new ResizeObserver(measure);
		observer.observe(element);
		return () => observer.disconnect();
	}, [isDesktop]);

	const effectiveWidth =
		containerWidth > 0 ? containerWidth : DEFAULT_VIEWPORT_WIDTH[activeBreakpoint];
	const isCompactActions = compactRowActions || effectiveWidth < 880;
	const actionsWidthPx = isCompactActions ? 56 : 204;

	const [contextMenu, setContextMenu] = useState<{
		user: UserListItem | null;
		x: number;
		y: number;
		open: boolean;
	}>({ user: null, x: 0, y: 0, open: false });

	const closeContextMenu = useCallback(() => {
		setContextMenu((current) => ({ ...current, open: false }));
	}, []);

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

	useEffect(() => {
		if (!contextMenu.open) return;
		const onKeyDown = (event: KeyboardEvent) => {
			if (event.key === "Escape") closeContextMenu();
		};
		const onScroll = (event: Event) => {
			const target = event.target;
			if (
				target instanceof Element &&
				target.closest("[data-users-context-menu]")
			) {
				return;
			}
			closeContextMenu();
		};
		window.addEventListener("keydown", onKeyDown);
		window.addEventListener("scroll", onScroll, true);
		return () => {
			window.removeEventListener("keydown", onKeyDown);
			window.removeEventListener("scroll", onScroll, true);
		};
	}, [closeContextMenu, contextMenu.open]);

	const activeColumns = useMemo(
		() => columns.filter((column) => columnVisibility[column.id] !== false),
		[columns, columnVisibility],
	);

	const visibleDesktopColumns = useMemo(
		() => fitColumnsToWidth(activeColumns, effectiveWidth, 44 + actionsWidthPx),
		[actionsWidthPx, activeColumns, effectiveWidth],
	);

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
						<div className="min-w-0 max-w-full overflow-hidden">{rendered}</div>
					);
					if (!column.tooltip || !tooltipText.trim()) {
						return cellBody;
					}
					return (
						<Tooltip>
							<TooltipTrigger asChild>
								<span className="block max-w-full min-w-0 overflow-hidden">
									{rendered}
								</span>
							</TooltipTrigger>
							<TooltipContent>
								<div
									dir="auto"
									className="max-h-[180px] max-w-[360px] overflow-y-auto whitespace-pre-wrap [word-break:break-word]"
								>
									<AppleEmojiText>{tooltipText}</AppleEmojiText>
								</div>
							</TooltipContent>
						</Tooltip>
					);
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

	const handleContextMenu = (event: ReactMouseEvent, user: UserListItem) => {
		if (!isDesktop) return;
		const actions = getUserRowActions(user);
		if (actions.length === 0) return;
		event.preventDefault();
		event.stopPropagation();
		setContextMenu({
			user,
			x: event.clientX,
			y: event.clientY,
			open: true,
		});
	};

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

	const contextMenuItems = contextMenu.user
		? orderRowActions(
				toMenuItems(getUserRowActions(contextMenu.user), contextMenu.user),
			)
		: [];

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

				{users.map((user) => (
					<UserMobileCard
						key={user.username}
						user={user}
						columns={activeColumns}
						selected={selectedSet.has(user.username)}
						expanded={expandedUsername === user.username}
						canViewTraffic={canViewTraffic}
						linkTemplates={linkTemplates}
						rowActions={getUserRowActions(user)}
						onSelectChange={(checked) => {
							if (checked) {
								onSelectionChange([...selectedUsernames, user.username]);
							} else {
								onSelectionChange(
									selectedUsernames.filter((name) => name !== user.username),
								);
							}
						}}
						onToggleExpand={() => onToggleExpand(user.username)}
						onEdit={canEditUser(user) ? () => onEditUser(user) : undefined}
						onDelete={
							canDeleteUser(user) ? () => onDeleteUser(user) : undefined
						}
						onOpenQr={onOpenQr}
					/>
				))}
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
			className="overflow-hidden rounded-[20px] border border-panel-border bg-panel-surface"
		>
			<Table
				aria-label={t("users")}
				dir={isRTL ? "rtl" : "ltr"}
				className="w-full table-auto"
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
													"inline-flex w-full cursor-pointer items-center gap-1 rounded-md py-1 text-start transition-colors min-[769px]:hover:text-panel-text focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-panel-accent",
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
												) : null}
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

				<TableBody>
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
								const isExpanded = expandedUsername === user.username;
								const isSelected = row.getIsSelected();

								return (
									<Fragment key={row.id}>
										<TableRow
											data-state={isSelected ? "selected" : undefined}
											data-expanded={isExpanded ? "true" : undefined}
											onClick={() => onToggleExpand(user.username)}
											onContextMenu={(event) => handleContextMenu(event, user)}
											className={cn(
												"cursor-pointer border-b border-panel-border transition-colors duration-150 last:border-b-0 min-[769px]:hover:bg-panel-row-hover",
												isSelected &&
													"bg-panel-accent/[0.06] min-[769px]:hover:bg-panel-accent/[0.09]",
												isExpanded && "border-b-0 bg-panel-elevated/25",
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
														style={
															cellMaxWidth
																? { maxWidth: cellMaxWidth }
																: undefined
														}
														className={cn(
															"px-2.5 py-3 align-middle text-sm text-panel-text xl:px-3",
															cellAlignClass,
															isSelect && "px-2 text-center",
															isActions && "text-end",
															config?.multiline && "whitespace-normal",
														)}
													>
														{flexRender(
															cell.column.columnDef.cell,
															cell.getContext(),
														)}
													</TableCell>
												);
											})}
										</TableRow>

										{isExpanded && (
											<TableRow className="border-b border-panel-border bg-panel-surface last:border-b-0 min-[769px]:hover:bg-panel-surface">
												<TableCell
													colSpan={visibleColumnCount}
													className="p-3 pt-1 whitespace-normal sm:p-4 sm:pt-1"
												>
													<div
														className="sticky start-0 max-w-full"
														style={
															containerWidth > 0
																? {
																		maxWidth: `${Math.max(containerWidth - 32, 260)}px`,
																	}
																: undefined
														}
													>
														{renderExpandedRow(user, hiddenDesktopColumnIds)}
													</div>
												</TableCell>
											</TableRow>
										)}
									</Fragment>
								);
							})}
				</TableBody>
			</Table>

			{contextMenu.user && contextMenuItems.length > 0 && (
				<DropdownMenu
					dir={isRTL ? "rtl" : "ltr"}
					open={contextMenu.open}
					onOpenChange={(open) => {
						if (!open) closeContextMenu();
					}}
				>
					<DropdownMenuTrigger asChild>
						<div
							style={{ top: `${contextMenu.y}px`, left: `${contextMenu.x}px` }}
							className="pointer-events-none fixed size-px opacity-0"
						/>
					</DropdownMenuTrigger>
					<DropdownMenuContent
						data-users-context-menu=""
						collisionPadding={12}
						onClick={(event) => event.stopPropagation()}
						onContextMenu={(event) => {
							event.preventDefault();
							event.stopPropagation();
						}}
						className="z-[2500] max-h-[min(50dvh,360px)] min-w-[220px] max-w-[calc(100vw-24px)] overflow-x-hidden overflow-y-auto overscroll-contain rounded-[16px] border-panel-border bg-panel-surface p-1.5 shadow-2xl"
					>
						{contextMenuItems.map((action) => (
							<DropdownMenuItem
								key={action.id}
								disabled={action.disabled}
								onSelect={(event) => {
									event.stopPropagation();
									closeContextMenu();
									action.onClick?.();
								}}
								className={cn(
									"min-h-9 gap-2.5 rounded-[10px] px-2.5 py-2",
									action.isDanger &&
										"text-red-700 focus:bg-panel-danger/12 focus:text-red-700 dark:text-red-400 dark:focus:text-red-400",
								)}
							>
								{action.icon}
								<span>{action.label}</span>
							</DropdownMenuItem>
						))}
					</DropdownMenuContent>
				</DropdownMenu>
			)}
		</div>
	);
};
