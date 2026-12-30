import {
	LabelFilter,
	type LabelFilterValue,
} from "components/labels/LabelFilter";
import {
	Collapsible,
	CollapsibleContent,
	CollapsibleTrigger,
} from "components/ui/collapsible";
import { Checkbox } from "components/ui/checkbox";
import { cn } from "lib/cn";
import { ChevronDown } from "lucide-react";
import { type FC, useState } from "react";
import {
	Select,
	SelectContent,
	SelectItem,
	SelectItemText,
	SelectTrigger,
	SelectValue,
} from "components/ui/select";
import { ADVANCED_FILTER_OPTIONS } from "constants/advancedFilters";
import { useTranslation } from "react-i18next";
import type { Admin } from "types/Admin";
import type { ServiceSummary } from "types/Service";

export const ALL_SELECT_VALUE = "__all__";

type UsersFilterFieldsProps = {
	isRTL: boolean;
	canViewTraffic: boolean;
	hasPrivilegedRole: boolean;
	currentUsername: string;
	activeFilters: string[];
	onToggleAdvancedFilter: (filterKey: string) => void;
	serviceId?: number;
	serviceOptions: ServiceSummary[];
	onServiceChange: (value: string) => void;
	ownerFilter?: string;
	adminOptions: Admin[];
	onAdminChange: (value: string) => void;
	labelFilter: LabelFilterValue;
	onLabelFilterChange: (next: LabelFilterValue) => void;
};

export const UsersFilterFields: FC<UsersFilterFieldsProps> = ({
	isRTL,
	canViewTraffic,
	hasPrivilegedRole,
	currentUsername,
	activeFilters,
	onToggleAdvancedFilter,
	serviceId,
	serviceOptions,
	onServiceChange,
	ownerFilter,
	adminOptions,
	onAdminChange,
	labelFilter,
	onLabelFilterChange,
}) => {
	const { t } = useTranslation();
	const [moreOpen, setMoreOpen] = useState(false);

	const getFilterLabel = (filterKey: string) => {
		const option = ADVANCED_FILTER_OPTIONS.find(
			(item) => item.key === filterKey,
		);
		return option ? t(option.labelKey, option.fallback) : filterKey;
	};

	const SECONDARY_FILTER_KEYS = new Set([
		"offline_24h",
		"sub_stale_24h",
		"sub_never_updated",
	]);
	const visibleOptions = ADVANCED_FILTER_OPTIONS.filter(
		(option) => option.key !== "top_speed" || canViewTraffic,
	);
	const primaryOptions = visibleOptions.filter(
		(option) => !SECONDARY_FILTER_KEYS.has(option.key),
	);
	const secondaryOptions = visibleOptions.filter((option) =>
		SECONDARY_FILTER_KEYS.has(option.key),
	);

	return (
		<div className="flex flex-col gap-3.5">
			<div className="grid grid-cols-2 gap-1">
				{primaryOptions.map((option) => (
					<label
						key={option.key}
						className="flex min-h-9 min-w-0 cursor-pointer items-center gap-2 rounded-[10px] px-2 text-xs font-medium text-panel-text transition-colors select-none min-[769px]:hover:bg-panel-elevated/70 max-md:min-h-11"
					>
						<Checkbox
							checked={activeFilters.includes(option.key)}
							onCheckedChange={() => onToggleAdvancedFilter(option.key)}
						/>
						<span className="truncate">{getFilterLabel(option.key)}</span>
					</label>
				))}
			</div>

			{secondaryOptions.length > 0 ? (
				<Collapsible
					open={moreOpen}
					onOpenChange={setMoreOpen}
					className="overflow-hidden rounded-[12px] border border-panel-border/70 bg-panel-elevated/20"
				>
					<CollapsibleTrigger className="flex min-h-9 w-full cursor-pointer items-center justify-between px-3 text-xs font-medium text-panel-text-secondary max-md:min-h-11">
						<span>{t("filters.advancedButton")}</span>
						<ChevronDown
							aria-hidden="true"
							className={cn(
								"size-3.5 shrink-0 text-panel-text-muted transition-transform duration-150",
								moreOpen && "rotate-180",
							)}
						/>
					</CollapsibleTrigger>
					<CollapsibleContent className="flex flex-col gap-0.5 border-t border-panel-border/60 p-1.5">
						{secondaryOptions.map((option) => (
							<label
								key={option.key}
								className="flex min-h-9 cursor-pointer items-center gap-2 rounded-[9px] px-2 text-xs text-panel-text transition-colors select-none min-[769px]:hover:bg-panel-elevated/70 max-md:min-h-11"
							>
								<Checkbox
									checked={activeFilters.includes(option.key)}
									onCheckedChange={() => onToggleAdvancedFilter(option.key)}
								/>
								<span>{getFilterLabel(option.key)}</span>
							</label>
						))}
					</CollapsibleContent>
				</Collapsible>
			) : null}

			<div className="flex flex-col gap-3 border-t border-panel-border pt-4">
				<div className="flex flex-col gap-1.5">
					<p className="text-xs font-semibold text-panel-text-secondary">
						{t("filters.advanced.serviceLabel")}
					</p>
					<Select
						value={serviceId ? String(serviceId) : ALL_SELECT_VALUE}
						onValueChange={onServiceChange}
					>
						<SelectTrigger className="h-9 rounded-[12px] border-panel-border bg-panel-elevated max-md:h-11">
							<SelectValue />
						</SelectTrigger>
						<SelectContent
							dir={isRTL ? "rtl" : "ltr"}
							collisionPadding={12}
							className="z-[13100] rounded-[12px]"
						>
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
					<div className="flex flex-col gap-1.5">
						<p className="text-xs font-semibold text-panel-text-secondary">
							{t("filters.advanced.adminLabel")}
						</p>
						<Select
							value={ownerFilter || ALL_SELECT_VALUE}
							onValueChange={onAdminChange}
						>
							<SelectTrigger className="h-9 rounded-[12px] border-panel-border bg-panel-elevated max-md:h-11">
								<SelectValue />
							</SelectTrigger>
							<SelectContent
								dir={isRTL ? "rtl" : "ltr"}
								collisionPadding={12}
								className="z-[13100] rounded-[12px]"
							>
								<SelectItem value={ALL_SELECT_VALUE}>
									<SelectItemText>
										{t("filters.advanced.adminAll")}
									</SelectItemText>
								</SelectItem>
								<SelectItem value={currentUsername}>
									<SelectItemText>
										{t("filters.advanced.adminMyUsers")}
									</SelectItemText>
								</SelectItem>
								{adminOptions
									.filter((record) => record.username !== currentUsername)
									.map((record) => (
										<SelectItem key={record.username} value={record.username}>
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
					onChange={onLabelFilterChange}
				/>
			</div>
		</div>
	);
};
