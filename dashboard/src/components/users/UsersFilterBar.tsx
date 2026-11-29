import type { SortingState } from "@tanstack/react-table";
import { SearchInput } from "components/common/SearchInput";
import {
	LabelFilter,
	type LabelFilterValue,
	labelFilterCount,
} from "components/labels/LabelFilter";
import { Badge } from "components/ui/badge";
import { Button } from "components/ui/button";
import { Checkbox } from "components/ui/checkbox";
import {
	DataTableSortMenu,
	type SortOption,
} from "components/ui/DataTableSortMenu";
import { Popover, PopoverContent, PopoverTrigger } from "components/ui/popover";
import {
	Select,
	SelectContent,
	SelectItem,
	SelectItemText,
	SelectTrigger,
	SelectValue,
} from "components/ui/select";
import {
	Tooltip,
	TooltipContent,
	TooltipTrigger,
} from "components/ui/tooltip";
import { ADVANCED_FILTER_OPTIONS } from "constants/advancedFilters";
import { useAdminsStore } from "contexts/AdminsContext";
import { useDashboard } from "contexts/DashboardContext";
import { useServicesStore } from "contexts/ServicesContext";
import useGetUser from "hooks/useGetUser";
import debounce from "lodash.debounce";
import { CircleHelp, Filter, Plus } from "lucide-react";
import type React from "react";
import { type FC, useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { AdminRole, AdminStatus, UserPermissionToggle } from "types/Admin";
import { canViewUserTraffic, isUserManagementLocked } from "utils/adminTraffic";

const ALL_SELECT_VALUE = "__all__";

const formatChipCount = (value: number, locale: string) =>
	new Intl.NumberFormat(locale || "en").format(value);

export const UsersFilterBar: FC = () => {
	const loading = useDashboard((state) => state.loading);
	const filters = useDashboard((state) => state.filters);
	const onFilterChange = useDashboard((state) => state.onFilterChange);
	const { t, i18n } = useTranslation();
	const locale = i18n.language || "en";
	const [search, setSearch] = useState("");
	const { userData } = useGetUser();
	const hasPrivilegedRole =
		userData.role === AdminRole.Sudo || userData.role === AdminRole.FullAccess;
	const canViewTraffic = canViewUserTraffic(userData);

	const userSortOptions = useMemo<SortOption[]>(
		() => [
			{ id: "username", label: t("username"), type: "text" },
			{ id: "id", label: t("usersTable.userId"), type: "number" },
			{ id: "status", label: t("usersTable.status"), type: "text" },
			{ id: "service", label: t("usersTable.service"), type: "text" },
			{ id: "admin", label: t("usersTable.admin"), type: "text" },
			{ id: "used_traffic", label: t("usersTable.traffic"), type: "number" },
			{
				id: "remaining_traffic",
				label: t("usersTable.remainingTraffic"),
				type: "number",
			},
			{
				id: "lifetime_used_traffic",
				label: t("usersTable.lifetimeUsage"),
				type: "number",
			},
			{ id: "expire", label: t("usersTable.expire"), type: "date" },
			{ id: "online", label: t("usersTable.online"), type: "date" },
			{
				id: "last_connection",
				label: t("bulkActions.delete.lastOnline"),
				type: "date",
			},
		],
		[t],
	);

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

	useEffect(() => {
		fetchServiceOptions({ limit: 1000 });
	}, [fetchServiceOptions]);

	useEffect(() => {
		if (hasPrivilegedRole) {
			fetchAdminOptions({ limit: 1000, offset: 0, sort: "username" });
		}
	}, [fetchAdminOptions, hasPrivilegedRole]);

	useEffect(() => {
		setSearch(filters.search ?? "");
	}, [filters.search]);

	const getFilterLabel = (filterKey: string) => {
		const option = ADVANCED_FILTER_OPTIONS.find(
			(item) => item.key === filterKey,
		);
		return option ? t(option.labelKey, option.fallback) : filterKey;
	};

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

	return (
		<div className="max-sm:contents sm:flex items-center gap-2 w-full min-w-0">
			<div className="flex min-w-0 items-center gap-2 max-sm:basis-full sm:flex-[1_1_auto] sm:max-w-[440px]">
				<SearchInput
					containerProps={{ className: "min-w-0 flex-1" }}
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
					loading={loading}
					onClear={clearSearch}
					rightElement={
						<Tooltip>
							<TooltipTrigger asChild>
								<div className="inline-flex items-center px-1 text-panel-text-muted">
									<CircleHelp className="size-4" />
								</div>
							</TooltipTrigger>
							<TooltipContent>{t("users.searchHelp")}</TooltipContent>
						</Tooltip>
					}
					className="rounded-full border-panel-border bg-panel-elevated focus-visible:border-panel-accent focus-visible:bg-panel-surface rb-users-search-input"
				/>
				<DataTableSortMenu
					options={userSortOptions}
					sorting={userSorting}
					onSortingChange={handleUserSortChange}
				/>
			</div>

			<Popover>
				<PopoverTrigger asChild>
					<div className="relative shrink-0">
						<Button
							aria-label={t("filters.advancedButton")}
							variant="outline"
							size="icon"
							className="size-9 rounded-full p-0 max-md:size-11"
						>
							<Filter className="size-4" />
						</Button>
						{hasClearableFilters && (
							<Badge className="pointer-events-none absolute -end-1 -top-1 rounded-full px-1.5 text-[10px] font-mono tabular-nums rb-users-filter-badge">
								{formatChipCount(activeFilterTotal, locale)}
							</Badge>
						)}
					</div>
				</PopoverTrigger>
				<PopoverContent
					collisionPadding={12}
					className="min-w-65 max-h-[var(--radix-popover-content-available-height)] overflow-y-auto rounded-[20px] border border-panel-border bg-panel-surface p-0"
				>
					<div className="border-b border-panel-border px-4 py-3 text-sm font-semibold text-panel-text">
						{t("filters.advancedTitle")}
					</div>
					<div className="p-4">
						<div className="flex flex-col gap-2.5">
							{ADVANCED_FILTER_OPTIONS.filter(
								(option) => option.key !== "top_speed" || canViewTraffic,
							).map((option) => (
								<label
									key={option.key}
									className="flex cursor-pointer items-center gap-2 text-sm text-panel-text"
								>
									<Checkbox
										checked={activeFilters.includes(option.key)}
										onCheckedChange={() => toggleAdvancedFilter(option.key)}
									/>
									<span>{getFilterLabel(option.key)}</span>
								</label>
							))}
						</div>
						<div className="mt-4 flex flex-col gap-3">
							<div>
								<p className="mb-1.5 text-sm font-semibold text-panel-text">
									{t("filters.advanced.serviceLabel")}
								</p>
								<Select
									value={serviceId ? String(serviceId) : ALL_SELECT_VALUE}
									onValueChange={handleServiceChange}
								>
									<SelectTrigger className="h-9 rounded-[12px] border-panel-border bg-panel-elevated">
										<SelectValue />
									</SelectTrigger>
									<SelectContent>
										<SelectItem value={ALL_SELECT_VALUE}>
											<SelectItemText>
												{t("filters.advanced.serviceAll")}
											</SelectItemText>
										</SelectItem>
										{serviceOptions.map((service) => (
											<SelectItem key={service.id} value={String(service.id)}>
												<SelectItemText>{service.name}</SelectItemText>
											</SelectItem>
										))}
									</SelectContent>
								</Select>
							</div>
							{hasPrivilegedRole && (
								<div>
									<p className="mb-1.5 text-sm font-semibold text-panel-text">
										{t("filters.advanced.adminLabel")}
									</p>
									<Select
										value={ownerFilter || ALL_SELECT_VALUE}
										onValueChange={handleAdminChange}
									>
										<SelectTrigger className="h-9 rounded-[12px] border-panel-border bg-panel-elevated">
											<SelectValue />
										</SelectTrigger>
										<SelectContent>
											<SelectItem value={ALL_SELECT_VALUE}>
												<SelectItemText>
													{t("filters.advanced.adminAll")}
												</SelectItemText>
											</SelectItem>
											<SelectItem value={userData.username}>
												<SelectItemText>
													{t("filters.advanced.adminMyUsers")}
												</SelectItemText>
											</SelectItem>
											{safeAdminOptions.map((record) => (
												<SelectItem
													key={record.username}
													value={record.username}
												>
													<SelectItemText>{record.username}</SelectItemText>
												</SelectItem>
											))}
										</SelectContent>
									</Select>
								</div>
							)}
							<LabelFilter
								type="user"
								value={labelFilter}
								onChange={(next) =>
									onFilterChange({
										groups: next.groups,
										tags: next.tags,
										tagMatchAll: next.tagMatchAll,
										offset: 0,
									})
								}
							/>
						</div>
						<Button
							onClick={clearAdvancedFilters}
							disabled={!hasClearableFilters}
							variant="ghost"
							size="sm"
							className="mt-4 w-full rounded-[12px] max-md:min-h-11"
						>
							{t("filters.advancedClear")}
						</Button>
					</div>
				</PopoverContent>
			</Popover>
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
			aria-label={t("createUser")}
			onClick={() => onCreateUser(true)}
			className="shrink-0 gap-2 rounded-[12px] bg-panel-accent px-4 font-semibold text-white shadow-xs whitespace-nowrap min-[769px]:hover:bg-panel-accent-hover max-md:min-h-11 rb-users-create-btn"
		>
			<Plus className="size-4" />
			{t("createUser")}
		</Button>
	);
};
