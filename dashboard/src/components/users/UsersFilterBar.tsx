import type { SortingState } from "@tanstack/react-table";
import { SearchInput } from "components/common/SearchInput";
import {
	type LabelFilterValue,
	labelFilterCount,
} from "components/labels/LabelFilter";
import { Button } from "components/ui/button";
import {
	DataTableSortMenu,
	type SortOption,
} from "components/ui/DataTableSortMenu";
import { Popover, PopoverContent, PopoverTrigger } from "components/ui/popover";
import {
	Sheet,
	SheetContent,
	SheetFooter,
	SheetHeader,
	SheetTitle,
	SheetTrigger,
} from "components/ui/sheet";
import { useAdminsStore } from "contexts/AdminsContext";
import { useDashboard } from "contexts/DashboardContext";
import { useServicesStore } from "contexts/ServicesContext";
import { useBreakpointValue } from "hooks/useBreakpointValue";
import useGetUser from "hooks/useGetUser";
import { cn } from "lib/cn";
import debounce from "lodash.debounce";
import {
	Activity,
	Calendar,
	ChartPie,
	CircleHelp,
	Clock,
	Database,
	Filter,
	Folder,
	Gauge,
	Hash,
	Layers,
	Plus,
	RefreshCw,
	Shield,
	Slash,
	Tag,
	Timer,
	TriangleAlert,
	User,
} from "lucide-react";
import type React from "react";
import { type FC, type ReactNode, useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { AdminRole, AdminStatus, UserPermissionToggle } from "types/Admin";
import { canViewUserTraffic, isUserManagementLocked } from "utils/adminTraffic";
import { formatLocalizedNumber, isPersianLanguage } from "utils/userFormatting";
import { UsersActiveFilters } from "./UsersActiveFilters";
import { ALL_SELECT_VALUE, UsersFilterFields } from "./UsersFilterFields";
import type { OverviewStatusKey } from "./UsersOverviewBand";
import { USER_STATUS_TONES } from "./userColors";

const SECONDARY_STATUS_ITEMS: ReadonlyArray<{
	key: Exclude<OverviewStatusKey, "active">;
	icon: typeof Timer;
}> = [
	{ key: "expired", icon: Clock },
	{ key: "limited", icon: TriangleAlert },
	{ key: "on_hold", icon: Timer },
	{ key: "disabled", icon: Slash },
];

type UsersFilterBarProps = {
	endActions?: ReactNode;
	statusBreakdown?: Partial<Record<OverviewStatusKey, number>>;
};

export const UsersFilterBar: FC<UsersFilterBarProps> = ({
	endActions,
	statusBreakdown,
}) => {
	const loading = useDashboard((state) => state.loading);
	const filters = useDashboard((state) => state.filters);
	const onFilterChange = useDashboard((state) => state.onFilterChange);
	const { t, i18n } = useTranslation();
	const lang = i18n.resolvedLanguage || i18n.language || "en";
	const isFa = isPersianLanguage(lang);
	const isRTL = i18n.dir(i18n.language) === "rtl";
	const isDesktop = useBreakpointValue({ base: false, md: true }) ?? false;
	const [search, setSearch] = useState("");
	const [desktopFilterOpen, setDesktopFilterOpen] = useState(false);
	const [mobileSheetOpen, setMobileSheetOpen] = useState(false);

	const { userData } = useGetUser();
	const hasPrivilegedRole =
		userData.role === AdminRole.Sudo || userData.role === AdminRole.FullAccess;
	const canViewTraffic = canViewUserTraffic(userData);

	const userSortOptions = useMemo<SortOption[]>(() => {
		const options: SortOption[] = [
			{
				id: "created_at",
				label: t("usersTable.createdAt"),
				type: "date",
				icon: <Calendar />,
			},
			{
				id: "username",
				label: t("username"),
				type: "text",
				icon: <User />,
			},
			{
				id: "id",
				label: t("usersTable.userId"),
				type: "number",
				icon: <Hash />,
			},
			{
				id: "status",
				label: t("usersTable.status"),
				type: "text",
				icon: <Activity />,
			},
			{
				id: "service",
				label: t("usersTable.service"),
				type: "text",
				icon: <Layers />,
			},
			{
				id: "group",
				label: t("groups.group"),
				type: "text",
				icon: <Folder />,
			},
			{
				id: "tags",
				label: t("tags.title"),
				type: "text",
				icon: <Tag />,
			},
		];
		if (hasPrivilegedRole) {
			options.push({
				id: "admin",
				label: t("usersTable.admin"),
				type: "text",
				icon: <Shield />,
			});
		}
		if (canViewTraffic) {
			options.push(
				{
					id: "data_limit",
					label: t("usersTable.totalVolume"),
					type: "number",
					icon: <Database />,
				},
				{
					id: "used_traffic",
					label: t("usersTable.traffic"),
					type: "number",
					icon: <ChartPie />,
				},
				{
					id: "remaining_traffic",
					label: t("usersTable.remainingTraffic"),
					type: "number",
					icon: <Gauge />,
				},
				{
					id: "lifetime_used_traffic",
					label: t("usersTable.lifetimeUsage"),
					type: "number",
					icon: <ChartPie />,
				},
				{
					id: "data_limit_reset_strategy",
					label: t("userDialog.periodicUsageReset"),
					type: "text",
					icon: <RefreshCw />,
				},
			);
		}
		options.push(
			{
				id: "expire",
				label: t("usersTable.expire"),
				type: "date",
				icon: <Calendar />,
			},
			{
				id: "online",
				label: t("usersTable.online"),
				type: "date",
				icon: <Clock />,
			},
			{
				id: "last_connection",
				label: t("bulkActions.delete.lastOnline"),
				type: "date",
				icon: <Clock />,
			},
		);
		return options;
	}, [canViewTraffic, hasPrivilegedRole, t]);

	const userSortKey = (filters.sort ?? "").replace(/^-/, "");
	const userSorting: SortingState = userSortOptions.some(
		(option) => option.id === userSortKey,
	)
		? [{ id: userSortKey, desc: (filters.sort ?? "").startsWith("-") }]
		: [];

	const handleUserSortChange = (next: SortingState) => {
		const item = next[0];
		onFilterChange({
			sort: item ? `${item.desc ? "-" : ""}${item.id}` : "-created_at",
			offset: 0,
		});
	};

	const activeFilters = filters.advancedFilters ?? [];
	const serviceId = filters.serviceId;
	const ownerFilter = filters.owner;
	const labelFilter: LabelFilterValue = {
		groups: filters.groups ?? [],
		tags: filters.tags ?? [],
		tagMatchAll: Boolean(filters.tagMatchAll),
	};
	const matchOptions = {
		matchCase: Boolean(filters.matchCase),
		matchWholeWord: Boolean(filters.matchWholeWord),
	};

	const rawServiceOptions = useServicesStore((state) => state.serviceOptions);
	const fetchServiceOptions = useServicesStore(
		(state) => state.fetchServiceOptions,
	);
	const serviceOptions = Array.isArray(rawServiceOptions)
		? rawServiceOptions
		: [];
	const adminOptions = useAdminsStore((state) => state.adminOptions);
	const fetchAdminOptions = useAdminsStore((state) => state.fetchAdminOptions);
	const safeAdminOptions = Array.isArray(adminOptions) ? adminOptions : [];

	const debouncedSearchChange = useMemo(
		() =>
			debounce((nextSearch: string) => {
				onFilterChange({
					search: nextSearch,
					offset: 0,
				});
			}, 300),
		[onFilterChange],
	);

	useEffect(() => {
		return () => {
			debouncedSearchChange.cancel();
		};
	}, [debouncedSearchChange]);

	const shouldLoadFilterOptions =
		desktopFilterOpen ||
		mobileSheetOpen ||
		Boolean(serviceId) ||
		Boolean(ownerFilter);

	useEffect(() => {
		if (!shouldLoadFilterOptions) return;
		fetchServiceOptions({ limit: 1000 });
	}, [fetchServiceOptions, shouldLoadFilterOptions]);

	useEffect(() => {
		if (hasPrivilegedRole && shouldLoadFilterOptions) {
			fetchAdminOptions({ limit: 1000, offset: 0, sort: "username" });
		}
	}, [fetchAdminOptions, hasPrivilegedRole, shouldLoadFilterOptions]);

	useEffect(() => {
		setSearch(filters.search ?? "");
	}, [filters.search]);

	const toggleAdvancedFilter = (filterKey: string) => {
		const nextFilters = activeFilters.includes(filterKey)
			? activeFilters.filter((item) => item !== filterKey)
			: [...activeFilters, filterKey];
		onFilterChange({
			advancedFilters: nextFilters,
			offset: 0,
		});
	};

	const clearAdvancedFilters = () => {
		if (
			activeFilters.length === 0 &&
			!serviceId &&
			!ownerFilter &&
			labelFilterCount(labelFilter) === 0
		) {
			return;
		}
		onFilterChange({
			advancedFilters: [],
			serviceId: undefined,
			owner: undefined,
			groups: [],
			tags: [],
			tagMatchAll: false,
			offset: 0,
		});
	};

	const clearAllFilters = () => {
		debouncedSearchChange.cancel();
		setSearch("");
		onFilterChange({
			search: "",
			status: undefined,
			advancedFilters: [],
			serviceId: undefined,
			owner: undefined,
			groups: [],
			tags: [],
			tagMatchAll: false,
			offset: 0,
		});
	};

	const handleServiceChange = (value: string) => {
		onFilterChange({
			serviceId: value === ALL_SELECT_VALUE ? undefined : Number(value),
			offset: 0,
		});
	};

	const handleAdminChange = (value: string) => {
		onFilterChange({
			owner: value === ALL_SELECT_VALUE ? undefined : value,
			offset: 0,
		});
	};

	const onSearchChange = (event: React.ChangeEvent<HTMLInputElement>) => {
		setSearch(event.target.value);
		debouncedSearchChange(event.target.value);
	};

	const clearSearch = () => {
		debouncedSearchChange.cancel();
		setSearch("");
		onFilterChange({
			...filters,
			offset: 0,
			search: "",
		});
	};

	const activeFilterTotal =
		activeFilters.length +
		(serviceId ? 1 : 0) +
		(ownerFilter ? 1 : 0) +
		labelFilterCount(labelFilter);
	const hasClearableFilters = activeFilterTotal > 0;

	const filterTriggerButton = (
		<Button
			aria-label={t("filters.advancedButton")}
			variant="outline"
			size="default"
			className={cn(
				"h-9 min-w-0 gap-1.5 rounded-[12px] border-panel-border bg-panel-surface px-2.5 text-xs font-medium text-panel-text-secondary shadow-2xs min-[769px]:hover:border-panel-border-strong min-[769px]:hover:bg-panel-elevated/70 min-[769px]:hover:text-panel-text max-md:h-11 max-sm:justify-center sm:px-3 sm:text-[13px]",
				hasClearableFilters &&
					"border-panel-accent/40 bg-panel-accent/10 text-panel-accent min-[769px]:hover:border-panel-accent/60 min-[769px]:hover:bg-panel-accent/15 min-[769px]:hover:text-panel-accent-hover",
			)}
		>
			<Filter aria-hidden="true" className="size-3.5 shrink-0" />
			<span className="truncate">{t("filters.advancedButton")}</span>
			{hasClearableFilters ? (
				<span
					dir={isFa ? "rtl" : "ltr"}
					className={cn(
						"inline-flex min-w-4.5 shrink-0 items-center justify-center rounded-full bg-panel-accent px-1 py-0.5 text-[11px] font-semibold leading-none text-white [unicode-bidi:isolate]",
						isFa
							? "[font-variant-numeric:normal] [font-feature-settings:normal]"
							: "rb-tabular tabular-nums",
					)}
				>
					{formatLocalizedNumber(activeFilterTotal, lang, {
						useGrouping: false,
					})}
				</span>
			) : null}
		</Button>
	);

	const filterFieldsContent = (
		<UsersFilterFields
			isRTL={isRTL}
			canViewTraffic={canViewTraffic}
			hasPrivilegedRole={hasPrivilegedRole}
			currentUsername={userData.username}
			activeFilters={activeFilters}
			onToggleAdvancedFilter={toggleAdvancedFilter}
			serviceId={serviceId}
			serviceOptions={serviceOptions}
			onServiceChange={handleServiceChange}
			ownerFilter={ownerFilter}
			adminOptions={safeAdminOptions}
			onAdminChange={handleAdminChange}
			labelFilter={labelFilter}
			onLabelFilterChange={(next) =>
				onFilterChange({
					groups: next.groups,
					tags: next.tags,
					tagMatchAll: next.tagMatchAll,
					offset: 0,
				})
			}
		/>
	);

	const activeSecondaryStatus =
		filters.status &&
		SECONDARY_STATUS_ITEMS.some((item) => item.key === filters.status)
			? (filters.status as Exclude<OverviewStatusKey, "active">)
			: null;

	return (
		<div className="flex w-full flex-col gap-2.5">
			<div
				role="group"
				aria-label={t("usersTable.status")}
				className="grid w-full grid-cols-2 gap-2 sm:gap-2.5 md:grid-cols-4"
			>
				{SECONDARY_STATUS_ITEMS.map(({ key, icon: Icon }) => {
					const isSelected = activeSecondaryStatus === key;
					const count = statusBreakdown?.[key] ?? 0;
					const label = t(`status.${key}`);
					const tone = USER_STATUS_TONES[key];
					return (
						<button
							key={key}
							type="button"
							aria-pressed={isSelected}
							onClick={() =>
								onFilterChange({
									status: isSelected ? undefined : key,
									offset: 0,
								})
							}
							className={cn(
								"group flex h-10 w-full min-w-0 cursor-pointer touch-manipulation items-center justify-between gap-2 rounded-[13px] border px-3 text-start transition-[background-color,border-color,color,transform] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] select-none active:scale-[0.985] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-panel-accent max-md:min-h-11",
								isSelected
									? "border-panel-accent/60 bg-panel-accent/[0.1] text-panel-accent"
									: "border-panel-border/80 bg-panel-surface text-panel-text-secondary min-[769px]:hover:border-panel-border-strong min-[769px]:hover:bg-panel-elevated/55 min-[769px]:hover:text-panel-text",
							)}
						>
							<span className="flex min-w-0 items-center gap-2">
								<span
									aria-hidden="true"
									className={cn(
										"flex size-6 shrink-0 items-center justify-center rounded-[8px] transition-colors duration-150",
										isSelected
											? "bg-panel-accent text-white"
											: cn("bg-panel-elevated/70", tone.text),
									)}
								>
									<Icon className="size-3.5" />
								</span>
								<span className="truncate text-xs font-medium">{label}</span>
							</span>
							<span
								dir={isFa ? "rtl" : "ltr"}
								className={cn(
									"shrink-0 rounded-md px-1.5 py-0.5 text-[11px] font-semibold leading-none [unicode-bidi:isolate]",
									isFa
										? "[font-variant-numeric:normal] [font-feature-settings:normal]"
										: "rb-tabular tabular-nums",
									isSelected
										? "bg-panel-accent/15 text-panel-accent"
										: "bg-panel-elevated/75 text-panel-text",
								)}
							>
								{formatLocalizedNumber(count, lang, { useGrouping: false })}
							</span>
						</button>
					);
				})}
			</div>

			<div className="flex flex-wrap items-center gap-2">
				<SearchInput
					containerProps={{
						className:
							"min-w-0 flex-[1_1_220px] border-panel-border bg-panel-surface shadow-2xs focus-within:bg-panel-surface dark:bg-panel-surface max-sm:basis-full",
					}}
					placeholder={t("search")}
					value={search}
					onChange={onSearchChange}
					matchOptions={matchOptions}
					onMatchOptionsChange={(options) =>
						onFilterChange({
							matchCase: options.matchCase,
							matchWholeWord: options.matchWholeWord,
							offset: 0,
						})
					}
					loading={loading && search.trim().length > 0}
					onClear={clearSearch}
					rightElement={
						<Popover>
							<PopoverTrigger asChild>
								<Button
									type="button"
									variant="ghost"
									size="icon-xs"
									aria-label={t("users.searchHelpLabel")}
									className="size-7 rounded-[8px] text-panel-text-muted min-[769px]:hover:bg-panel-elevated/80 min-[769px]:hover:text-panel-text max-md:size-9"
								>
									<CircleHelp aria-hidden="true" className="size-3.5" />
								</Button>
							</PopoverTrigger>
							<PopoverContent
								dir={isRTL ? "rtl" : "ltr"}
								align="end"
								sideOffset={6}
								collisionPadding={12}
								onCloseAutoFocus={(event) => event.preventDefault()}
								className="z-[2000] w-[264px] max-w-[calc(100vw-24px)] rounded-[14px] border border-panel-border bg-panel-surface p-3 text-xs leading-5 text-panel-text-secondary shadow-[0_18px_48px_-12px_rgba(0,0,0,0.45)]"
							>
								{t("users.searchHelp")}
							</PopoverContent>
						</Popover>
					}
				/>

				<div className="flex shrink-0 flex-wrap items-center gap-1.5 max-sm:w-full max-sm:[&>*]:flex-[1_0_auto]">
					{isDesktop ? (
						<Popover
							open={desktopFilterOpen}
							onOpenChange={setDesktopFilterOpen}
						>
							<PopoverTrigger asChild>{filterTriggerButton}</PopoverTrigger>
							<PopoverContent
								dir={isRTL ? "rtl" : "ltr"}
								align="end"
								sideOffset={6}
								collisionPadding={12}
								onCloseAutoFocus={(event) => event.preventDefault()}
								className="z-[2000] flex max-h-[min(var(--radix-popover-content-available-height,calc(100dvh-24px)),calc(100dvh-48px))] w-[340px] max-w-[calc(100vw-24px)] flex-col overflow-hidden rounded-[18px] border border-panel-border bg-panel-surface p-0 text-panel-text shadow-[0_18px_48px_-12px_rgba(0,0,0,0.45)]"
							>
								<div className="flex shrink-0 items-center justify-between border-b border-panel-border/70 px-4 py-3">
									<span className="text-sm font-semibold text-panel-text">
										{t("filters.advancedTitle")}
									</span>
									{hasClearableFilters ? (
										<Button
											type="button"
											onClick={clearAdvancedFilters}
											variant="ghost"
											size="xs"
											className="rounded-[10px] text-panel-text-secondary min-[769px]:hover:bg-panel-elevated min-[769px]:hover:text-panel-text"
										>
											{t("filters.advancedClear")}
										</Button>
									) : null}
								</div>
								<div className="min-h-0 flex-1 overflow-y-auto overscroll-contain p-4">
									{filterFieldsContent}
								</div>
							</PopoverContent>
						</Popover>
					) : (
						<Sheet open={mobileSheetOpen} onOpenChange={setMobileSheetOpen}>
							<SheetTrigger asChild>{filterTriggerButton}</SheetTrigger>
							<SheetContent
								side="bottom"
								dir={isRTL ? "rtl" : "ltr"}
								className="flex max-h-[85dvh] flex-col gap-0 overflow-hidden rounded-t-[20px] border-t border-panel-border bg-panel-surface p-0 pb-[env(safe-area-inset-bottom,0px)]"
							>
								<SheetHeader className="border-b border-panel-border px-5 py-4 pe-12 text-start">
									<SheetTitle>{t("filters.advancedTitle")}</SheetTitle>
								</SheetHeader>
								<div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 py-4">
									{filterFieldsContent}
								</div>
								<SheetFooter className="flex-row gap-2 border-t border-panel-border px-5 py-3">
									<Button
										type="button"
										onClick={clearAdvancedFilters}
										disabled={!hasClearableFilters}
										variant="outline"
										className="min-h-11 flex-1 rounded-[12px] border-panel-border/85 bg-transparent text-panel-text-secondary min-[769px]:hover:bg-panel-elevated min-[769px]:hover:text-panel-text"
									>
										{t("filters.advancedClear")}
									</Button>
									<Button
										type="button"
										onClick={() => setMobileSheetOpen(false)}
										className="min-h-11 flex-1 rounded-[12px] bg-panel-accent text-white min-[769px]:hover:bg-panel-accent-hover min-[769px]:hover:text-white"
									>
										{t("close")}
									</Button>
								</SheetFooter>
							</SheetContent>
						</Sheet>
					)}

					<DataTableSortMenu
						options={userSortOptions}
						sorting={userSorting}
						defaultSort={{ id: "created_at", desc: true }}
						onSortingChange={handleUserSortChange}
						showLabel
						triggerClassName="h-9 min-w-0 rounded-[12px] border border-panel-border bg-panel-surface shadow-2xs min-[769px]:hover:border-panel-border-strong min-[769px]:hover:bg-panel-elevated/70 max-sm:justify-center max-md:h-11"
					/>

					{endActions}
				</div>
			</div>

			<UsersActiveFilters
				filters={filters}
				currentUsername={userData.username}
				serviceOptions={serviceOptions}
				onFilterChange={onFilterChange}
				onClearSearch={clearSearch}
				onClearAll={clearAllFilters}
			/>
		</div>
	);
};

export const UsersCreateButton: FC = () => {
	const onCreateUser = useDashboard((state) => state.onCreateUser);
	const { t } = useTranslation();
	const { userData } = useGetUser();
	const hasPrivilegedRole =
		userData.role === AdminRole.Sudo || userData.role === AdminRole.FullAccess;
	const canCreateUsers =
		userData.role === AdminRole.FullAccess ||
		Boolean(userData.permissions?.users?.[UserPermissionToggle.Create]);
	const isCurrentAdminDisabled =
		!hasPrivilegedRole && userData.status === AdminStatus.Disabled;
	const showCreateButton =
		canCreateUsers &&
		!isCurrentAdminDisabled &&
		!isUserManagementLocked(userData);

	if (!showCreateButton) return null;

	return (
		<Button
			type="button"
			aria-label={t("createUser")}
			onClick={() => onCreateUser(true)}
			className="h-9 shrink-0 gap-1.5 rounded-[12px] bg-panel-accent px-3.5 text-[13px] font-semibold text-white shadow-[0_1px_2px_rgba(0,0,0,0.14),inset_0_1px_0_0_rgba(255,255,255,0.22)] whitespace-nowrap min-[769px]:hover:bg-panel-accent-hover min-[769px]:hover:text-white max-md:min-h-11"
		>
			<Plus aria-hidden="true" className="size-4" strokeWidth={2.2} />
			<span>{t("createUser")}</span>
		</Button>
	);
};
