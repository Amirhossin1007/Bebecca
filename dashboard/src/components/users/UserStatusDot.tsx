import { cn } from "lib/cn";
import type { FC } from "react";
import { useTranslation } from "react-i18next";

type UserOnlineBadgeProps = {
	isOnline: boolean;
};

export const UserOnlineBadge: FC<UserOnlineBadgeProps> = ({ isOnline }) => {
	const { t } = useTranslation();

	return (
		<span
			data-slot="user-online-badge"
			data-online={isOnline ? "true" : "false"}
			className={cn(
				"inline-flex w-fit items-center gap-1.5 rounded-[12px] px-2.5 py-0.5 text-xs font-medium whitespace-nowrap",
				isOnline
					? "bg-green-600/12 text-green-700 dark:bg-panel-success/15 dark:text-panel-success"
					: "bg-panel-elevated text-panel-text-secondary",
			)}
		>
			<span
				aria-hidden="true"
				className={cn(
					"size-2 shrink-0 rounded-full",
					isOnline
						? "bg-green-600 dark:bg-panel-success"
						: "bg-panel-text-muted",
				)}
			/>
			<span>{t(isOnline ? "usersTable.online" : "usersTable.offline")}</span>
		</span>
	);
};
