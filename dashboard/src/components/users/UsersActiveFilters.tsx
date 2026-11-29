import { Button } from "components/ui/button";
import { ADVANCED_FILTER_OPTIONS } from "constants/advancedFilters";
import type { FilterType } from "contexts/DashboardContext";
import { cn } from "lib/cn";
import { X } from "lucide-react";
import type { FC } from "react";
import { useTranslation } from "react-i18next";
import { NO_GROUP_FILTER, useGroups } from "service/labels";
import type { ServiceSummary } from "types/Service";
import { USER_STATUS_TONES } from "./userColors";

type ActiveFilterChip = {
	id: string;
	label: string;
	dotClass?: string;
	ltrValue?: string;
	onRemove: () => void;
};

type UsersActiveFiltersProps = {
	filters: FilterType;
	currentUsername: string;
	serviceOptions: ServiceSummary[];
	onFilterChange: (next: Partial<FilterType>) => void;
	onClearSearch: () => void;
	onClearAll: () => void;
};

export const UsersActiveFilters: FC<UsersActiveFiltersProps> = ({
	filters,
	currentUsername,
	serviceOptions,
	onFilterChange,
	onClearSearch,
	onClearAll,
}) => {
	const { t } = useTranslation();
	const groupIds = filters.groups ?? [];
	const { data: userGroups = [] } = useGroups("user", groupIds.length > 0);

	const getAdvancedFilterLabel = (filterKey: string) => {
		const option = ADVANCED_FILTER_OPTIONS.find(
			(item) => item.key === filterKey,
		);
		return option ? t(option.labelKey, option.fallback) : filterKey;
	};

	const chips: ActiveFilterChip[] = [];
	const trimmedSearch = filters.search?.trim();

	if (trimmedSearch) {
		chips.push({
			id: "search",
			label: `${t("search")}:`,
			ltrValue: trimmedSearch,
			onRemove: onClearSearch,
		});
	}

	if (filters.status) {
		const activeStatus = filters.status;
		chips.push({
			id: `status-${activeStatus}`,
			label: t(`status.${activeStatus}`),
			dotClass: USER_STATUS_TONES[activeStatus]?.dot,
			onRemove: () => onFilterChange({ status: undefined, offset: 0 }),
		});
	}

	for (const filterKey of filters.advancedFilters ?? []) {
		chips.push({
			id: `adv-${filterKey}`,
			label: getAdvancedFilterLabel(filterKey),
			onRemove: () =>
				onFilterChange({
					advancedFilters: (filters.advancedFilters ?? []).filter(
						(item) => item !== filterKey,
					),
					offset: 0,
				}),
		});
	}

	if (filters.serviceId) {
		const serviceName =
			serviceOptions.find((item) => item.id === filters.serviceId)?.name ??
			String(filters.serviceId);
		chips.push({
			id: `service-${filters.serviceId}`,
			label: t("filters.advanced.serviceTag", { name: serviceName }),
			onRemove: () => onFilterChange({ serviceId: undefined, offset: 0 }),
		});
	}

	if (filters.owner) {
		const isSelf = filters.owner === currentUsername;
		chips.push({
			id: `owner-${filters.owner}`,
			label: isSelf
				? t("filters.advanced.adminTagMine")
				: `${t("usersTable.admin")}:`,
			ltrValue: isSelf ? undefined : filters.owner,
			onRemove: () => onFilterChange({ owner: undefined, offset: 0 }),
		});
	}

	for (const groupId of groupIds) {
		const resolvedGroupName =
			groupId === NO_GROUP_FILTER
				? t("groups.noGroup")
				: (userGroups.find((item) => String(item.id) === groupId)?.name ??
					groupId);
		chips.push({
			id: `group-${groupId}`,
			label: `${t("groups.filterLabel")}: ${resolvedGroupName}`,
			onRemove: () =>
				onFilterChange({
					groups: groupIds.filter((item) => item !== groupId),
					offset: 0,
				}),
		});
	}

	for (const tag of filters.tags ?? []) {
		chips.push({
			id: `tag-${tag}`,
			label: `${t("tags.filterLabel")}:`,
			ltrValue: tag,
			onRemove: () =>
				onFilterChange({
					tags: (filters.tags ?? []).filter((item) => item !== tag),
					offset: 0,
				}),
		});
	}

	if (chips.length === 0) return null;

	return (
		<div
			data-slot="users-active-filters"
			className="mt-2 flex flex-wrap items-center gap-1.5 border-t border-panel-border/60 pt-2"
		>
			{chips.map((chip) => (
				<button
					key={chip.id}
					type="button"
					onClick={chip.onRemove}
					aria-label={`${t("clear")}: ${chip.label}${chip.ltrValue ? ` ${chip.ltrValue}` : ""}`}
					className="group inline-flex min-h-7 cursor-pointer touch-manipulation items-center gap-1.5 rounded-[10px] border border-panel-border/80 bg-panel-elevated/45 ps-2.5 pe-2 text-xs font-medium text-panel-text transition-[background-color,border-color,transform] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] select-none active:scale-[0.97] min-[769px]:hover:border-panel-border-strong min-[769px]:hover:bg-panel-elevated max-md:min-h-11"
				>
					{chip.dotClass ? (
						<span
							aria-hidden="true"
							className={cn("size-1.5 shrink-0 rounded-full", chip.dotClass)}
						/>
					) : null}
					<span className="truncate">{chip.label}</span>
					{chip.ltrValue ? (
						<span
							dir="ltr"
							className="max-w-[160px] truncate font-semibold text-panel-text [unicode-bidi:isolate]"
						>
							{chip.ltrValue}
						</span>
					) : null}
					<X
						aria-hidden="true"
						className="size-3.5 shrink-0 text-panel-text-muted transition-colors min-[769px]:group-hover:text-panel-text"
					/>
				</button>
			))}

			{chips.length > 1 && (
				<Button
					variant="ghost"
					size="xs"
					onClick={onClearAll}
					className="h-7 rounded-[10px] px-2.5 text-xs font-medium text-panel-text-secondary max-md:min-h-11"
				>
					{t("filters.advancedClear")}
				</Button>
			)}
		</div>
	);
};
