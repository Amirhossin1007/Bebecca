import { cn } from "lib/cn";
import type { FC } from "react";
import { useTranslation } from "react-i18next";

type UserAdminChipProps = {
	adminUsername?: string | null;
	show?: boolean;
	className?: string;
};

export const UserAdminChip: FC<UserAdminChipProps> = ({
	adminUsername,
	show = true,
	className,
}) => {
	const { t } = useTranslation();

	if (!show || !adminUsername) return null;

	return (
		<span
			data-slot="user-admin-chip"
			className={cn(
				"inline-flex max-w-full min-w-0 items-center gap-1 truncate text-xs font-medium text-panel-text-secondary",
				className,
			)}
		>
			<span className="shrink-0">{t("usersTable.by")}</span>
			<span
				dir="ltr"
				className="min-w-0 truncate font-semibold [unicode-bidi:isolate]"
			>
				{adminUsername}
			</span>
		</span>
	);
};
