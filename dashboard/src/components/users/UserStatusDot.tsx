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
					? "bg-emerald-500/12 text-emerald-700 dark:bg-emerald-500/15 dark:text-emerald-400"
					: "bg-panel-elevated text-panel-text-secondary",
			)}
		>
			<span
				aria-hidden="true"
				className={cn(
					"size-2 shrink-0 rounded-full",
					isOnline
						? "bg-emerald-600 dark:bg-emerald-400"
						: "bg-panel-text-muted",
				)}
			/>
			<span>{t(isOnline ? "usersTable.online" : "usersTable.offline")}</span>
		</span>
	);
};
