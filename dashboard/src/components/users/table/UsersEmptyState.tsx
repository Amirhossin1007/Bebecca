import AddFileIcon from "assets/add_file.svg?react";
import { Button } from "components/ui/button";
import { useDashboard } from "contexts/DashboardContext";
import type { FC } from "react";
import { useTranslation } from "react-i18next";

type UsersEmptyStateProps = {
	isFiltered: boolean;
	isCreateDisabled: boolean;
};

export const UsersEmptyState: FC<UsersEmptyStateProps> = ({
	isFiltered,
	isCreateDisabled,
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
		<div className="flex w-full flex-col items-center gap-4 rounded-[20px] border border-panel-border bg-panel-surface p-5 py-8">
			<AddFileIcon className="max-h-[200px] max-w-[200px] dark:[&_circle[fill='#3182CE']]:[fill:var(--color-primary-300)] dark:[&_path[fill='#ccc']]:[fill:var(--color-gray-700)] dark:[&_path[fill='#e6e6e6']]:[fill:var(--color-gray-700)] dark:[&_path[fill='#f2f2f2']]:[fill:var(--color-gray-700)] dark:[&_path[fill='#fff']]:[fill:var(--color-gray-800)] light:[&_circle[fill='#3182CE']]:[fill:var(--color-primary-500)] light:[&_path[fill='#ccc']]:[fill:var(--color-gray-300)] light:[&_path[fill='#e6e6e6']]:[fill:var(--color-gray-300)] light:[&_path[fill='#f2f2f2']]:[fill:var(--color-gray-300)]" />
			<p className="font-medium text-panel-text-secondary">
				{isFiltered ? t("usersTable.noUserMatched") : t("usersTable.noUser")}
			</p>
			{!isFiltered && !isCreateDisabled && (
				<Button
					onClick={handleCreate}
					size="sm"
					className="rounded-[12px] bg-panel-accent text-white min-[769px]:hover:bg-panel-accent-hover max-md:min-h-11"
				>
					{t("createUser")}
				</Button>
			)}
		</div>
	);
};
