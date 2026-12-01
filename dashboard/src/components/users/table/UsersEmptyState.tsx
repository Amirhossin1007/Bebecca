import AddFileIcon from "assets/add_file.svg?react";
import { Button } from "components/ui/button";
import { spotlightRef } from "components/users/pointerSpotlight";
import { useDashboard } from "contexts/DashboardContext";
import type { FC } from "react";
import { useTranslation } from "react-i18next";

type UsersEmptyStateProps = {
	isFiltered: boolean;
	isCreateDisabled: boolean;
	onClearFilters?: () => void;
};

export const UsersEmptyState: FC<UsersEmptyStateProps> = ({
	isFiltered,
	isCreateDisabled,
	onClearFilters,
}) => {
	const { t } = useTranslation();
	const onCreateUser = useDashboard((state) => state.onCreateUser);

	const handleCreate = () => {
		if (isCreateDisabled) {
			return;
		}
		onCreateUser(true);
	};

	return (
		<div
			ref={spotlightRef}
			className="rb-stat-card relative flex w-full flex-col items-center gap-4 overflow-hidden p-5 py-8 text-center"
		>
			<div aria-hidden="true" className="rb-stat-spotlight" />
			<AddFileIcon className="relative z-[1] max-h-[180px] max-w-[180px] dark:[&_circle[fill='#3182CE']]:[fill:var(--color-primary-300)] dark:[&_path[fill='#ccc']]:[fill:var(--color-gray-700)] dark:[&_path[fill='#e6e6e6']]:[fill:var(--color-gray-700)] dark:[&_path[fill='#f2f2f2']]:[fill:var(--color-gray-700)] dark:[&_path[fill='#fff']]:[fill:var(--color-gray-800)] light:[&_circle[fill='#3182CE']]:[fill:var(--color-primary-500)] light:[&_path[fill='#ccc']]:[fill:var(--color-gray-300)] light:[&_path[fill='#e6e6e6']]:[fill:var(--color-gray-300)] light:[&_path[fill='#f2f2f2']]:[fill:var(--color-gray-300)]" />
			<p className="relative z-[1] text-sm font-medium text-panel-text-secondary">
				{isFiltered ? t("usersTable.noUserMatched") : t("usersTable.noUser")}
			</p>
			{isFiltered && onClearFilters ? (
				<Button
					type="button"
					onClick={onClearFilters}
					variant="outline"
					size="sm"
					className="relative z-[1] h-9 rounded-[12px] border-panel-border/85 bg-panel-surface px-4 text-xs font-semibold text-panel-text-secondary dark:border-panel-border/85 dark:bg-panel-surface min-[769px]:hover:border-panel-border-strong min-[769px]:hover:bg-panel-elevated min-[769px]:hover:text-panel-text dark:min-[769px]:hover:bg-panel-elevated dark:min-[769px]:hover:text-panel-text max-md:min-h-11 sm:text-[13px]"
				>
					{t("filters.advancedClear")}
				</Button>
			) : null}
			{!isFiltered && !isCreateDisabled && (
				<Button
					type="button"
					onClick={handleCreate}
					size="sm"
					className="relative z-[1] h-9 rounded-[12px] bg-blue-600 px-4 text-xs font-semibold text-white min-[769px]:hover:bg-blue-500 min-[769px]:hover:text-white dark:bg-blue-600 dark:min-[769px]:hover:bg-blue-500 max-md:min-h-11 sm:text-[13px]"
				>
					{t("createUser")}
				</Button>
			)}
		</div>
	);
};
