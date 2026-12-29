import { AppleEmojiText } from "components/common/AppleEmojiText";
import { Button } from "components/ui/button";
import { ADVANCED_FILTER_OPTIONS } from "constants/advancedFilters";
import type { FilterType } from "contexts/DashboardContext";
import { cn } from "lib/cn";
import { X } from "lucide-react";
import { type FC, useMemo, useRef } from "react";
import { useTranslation } from "react-i18next";
import { NO_GROUP_FILTER, useGroups } from "service/labels";
import type { ServiceSummary } from "types/Service";
import { USER_STATUS_TONES } from "./userColors";
import { useExpandPresence } from "./table/ExpandReveal";

type ActiveFilterChip = {
	id: string;
	label: string;
	dotClass?: string;
	ltrValue?: string;
	valueDir?: "ltr" | "auto";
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
	const lastChipsRef = useRef<ActiveFilterChip[]>([]);

	const chips = useMemo<ActiveFilterChip[]>(() => {
		const getAdvancedFilterLabel = (filterKey: string) => {
			const option = ADVANCED_FILTER_OPTIONS.find(
				(item) => item.key === filterKey,
			);
			return option ? t(option.labelKey, option.fallback) : filterKey;
		};

		const nextChips: ActiveFilterChip[] = [];
		const trimmedSearch = filters.search?.trim();

		if (trimmedSearch) {
			nextChips.push({
				id: "search",
				label: `${t("search")}:`,
				ltrValue: trimmedSearch,
				onRemove: onClearSearch,
			});
		}

		if (filters.status) {
			const activeStatus = filters.status;
			nextChips.push({
				id: `status-${activeStatus}`,
				label: t(`status.${activeStatus}`),
				dotClass: USER_STATUS_TONES[activeStatus]?.dot,
				onRemove: () => onFilterChange({ status: undefined, offset: 0 }),
			});
		}

		for (const filterKey of filters.advancedFilters ?? []) {
			nextChips.push({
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
			nextChips.push({
				id: `service-${filters.serviceId}`,
				label: t("filters.advanced.serviceTag", { name: serviceName }),
				onRemove: () => onFilterChange({ serviceId: undefined, offset: 0 }),
			});
		}

		if (filters.owner) {
			const isSelf = filters.owner === currentUsername;
			nextChips.push({
				id: `owner-${filters.owner}`,
				label: isSelf
					? t("filters.advanced.adminTagMine")
					: `${t("usersTable.admin")}:`,
				ltrValue: isSelf ? undefined : filters.owner,
				onRemove: () => onFilterChange({ owner: undefined, offset: 0 }),
			});
		}

		for (const groupId of groupIds) {
			const isNoGroup = groupId === NO_GROUP_FILTER;
			const resolvedGroupName = isNoGroup
				? t("groups.noGroup")
				: (userGroups.find((item) => String(item.id) === groupId)?.name ??
					groupId);
			nextChips.push({
				id: `group-${groupId}`,
				label: isNoGroup
					? `${t("groups.filterLabel")}: ${resolvedGroupName}`
					: `${t("groups.filterLabel")}:`,
				ltrValue: isNoGroup ? undefined : resolvedGroupName,
				valueDir: "auto",
				onRemove: () =>
					onFilterChange({
						groups: groupIds.filter((item) => item !== groupId),
						offset: 0,
					}),
			});
		}

		for (const tag of filters.tags ?? []) {
			nextChips.push({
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

		return nextChips;
	}, [
		currentUsername,
		filters.advancedFilters,
		filters.owner,
		filters.search,
		filters.serviceId,
		filters.status,
		filters.tags,
		groupIds,
		onClearSearch,
		onFilterChange,
		serviceOptions,
		t,
		userGroups,
	]);

	if (chips.length > 0) {
		lastChipsRef.current = chips;
	}

	const isOpen = chips.length > 0;
	const { mounted, revealed, handleTransitionEnd } = useExpandPresence(
		isOpen,
		260,
	);
	const displayChips = isOpen ? chips : lastChipsRef.current;

	if (!mounted || displayChips.length === 0) return null;

	return (
		<div
			data-slot="users-active-filters"
			inert={!isOpen || undefined}
			onTransitionEnd={(event) => {
				if (event.propertyName === "grid-template-rows") {
					handleTransitionEnd(event.target === event.currentTarget);
				}
			}}
			className={cn(
				"grid overflow-hidden transition-[grid-template-rows] duration-[220ms] ease-[cubic-bezier(0.23,1,0.32,1)] motion-reduce:transition-none",
				revealed ? "grid-rows-[1fr]" : "grid-rows-[0fr]",
			)}
		>
			<div className="min-h-0 overflow-hidden">
				<div
					className={cn(
						"flex flex-wrap items-center gap-1.5 pt-2 transition-transform duration-[220ms] ease-[cubic-bezier(0.23,1,0.32,1)] motion-reduce:transition-none",
						revealed ? "translate-y-0" : "-translate-y-1.5",
					)}
				>
					{displayChips.map((chip) => (
						<button
							key={chip.id}
							type="button"
							onClick={chip.onRemove}
							aria-label={`${t("clear")}: ${chip.label}${chip.ltrValue ? ` ${chip.ltrValue}` : ""}`}
							className="group inline-flex min-h-7 cursor-pointer touch-manipulation items-center gap-1.5 rounded-[10px] border border-panel-border bg-panel-surface ps-2.5 pe-2 text-xs font-medium text-panel-text shadow-2xs transition-[background-color,border-color,transform] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] select-none active:scale-[0.97] min-[769px]:hover:border-panel-border-strong min-[769px]:hover:bg-panel-elevated max-md:min-h-11"
						>
							{chip.dotClass ? (
								<span
									aria-hidden="true"
									className={cn(
										"size-1.5 shrink-0 rounded-full",
										chip.dotClass,
									)}
								/>
							) : null}
							<span className="truncate">
								<AppleEmojiText>{chip.label}</AppleEmojiText>
							</span>
							{chip.ltrValue ? (
								<span
									dir={chip.valueDir ?? "ltr"}
									className="max-w-[160px] truncate font-semibold text-panel-text [unicode-bidi:isolate]"
								>
									<AppleEmojiText>{chip.ltrValue}</AppleEmojiText>
								</span>
							) : null}
							<X
								aria-hidden="true"
								className="size-3.5 shrink-0 text-panel-text-muted transition-colors min-[769px]:group-hover:text-panel-text"
							/>
						</button>
					))}

					{displayChips.length > 1 && (
						<Button
							variant="ghost"
							size="xs"
							onClick={onClearAll}
							className="h-7 rounded-[10px] px-2.5 text-xs font-medium text-panel-text-secondary min-[769px]:hover:bg-panel-elevated min-[769px]:hover:text-panel-text max-md:min-h-11"
						>
							{t("filters.advancedClear")}
						</Button>
					)}
				</div>
			</div>
		</div>
	);
};
