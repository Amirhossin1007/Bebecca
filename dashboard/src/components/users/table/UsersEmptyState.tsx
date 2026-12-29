import AddFileIcon from "assets/add_file.svg?react";
import { Button } from "components/ui/button";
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
		<div className="flex w-full flex-col items-center gap-4 rounded-[20px] border border-panel-border/80 bg-panel-surface p-5 py-8 text-center">
			<AddFileIcon className="max-h-[180px] max-w-[180px] dark:[&_circle[fill='#3182CE']]:[fill:var(--color-primary-300)] dark:[&_path[fill='#ccc']]:[fill:var(--color-gray-700)] dark:[&_path[fill='#e6e6e6']]:[fill:var(--color-gray-700)] dark:[&_path[fill='#f2f2f2']]:[fill:var(--color-gray-700)] dark:[&_path[fill='#fff']]:[fill:var(--color-gray-800)] light:[&_circle[fill='#3182CE']]:[fill:var(--color-primary-500)] light:[&_path[fill='#ccc']]:[fill:var(--color-gray-300)] light:[&_path[fill='#e6e6e6']]:[fill:var(--color-gray-300)] light:[&_path[fill='#f2f2f2']]:[fill:var(--color-gray-300)]" />
			<p className="text-sm font-medium text-panel-text-secondary">
				{isFiltered ? t("usersTable.noUserMatched") : t("usersTable.noUser")}
			</p>
			{isFiltered && onClearFilters ? (
				<Button
					type="button"
					onClick={onClearFilters}
					variant="outline"
					size="sm"
					className="h-9 rounded-[12px] border-panel-border/85 bg-panel-surface px-4 text-xs font-semibold text-panel-text-secondary min-[769px]:hover:border-panel-border-strong min-[769px]:hover:bg-panel-elevated min-[769px]:hover:text-panel-text max-md:min-h-11 sm:text-[13px]"
				>
					{t("filters.advancedClear")}
				</Button>
			) : null}
			{!isFiltered && !isCreateDisabled && (
				<Button
					type="button"
					onClick={handleCreate}
					size="sm"
					className="h-9 rounded-[12px] bg-panel-accent px-4 text-xs font-semibold text-white min-[769px]:hover:bg-panel-accent-hover min-[769px]:hover:text-white max-md:min-h-11 sm:text-[13px]"
				>
					{t("createUser")}
				</Button>
			)}
		</div>
	);
};
