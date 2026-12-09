import { formatUsagePair, UserOnlineBadge } from "components/users";
import { USER_STATUS_TONES } from "components/users/userColors";
import { useDashboard } from "contexts/DashboardContext";
import { cn } from "lib/cn";
import { ArrowDown, ArrowUp } from "lucide-react";
import type { FC } from "react";
import { useTranslation } from "react-i18next";
import type { UserListItem } from "types/User";
import { formatBytes } from "utils/formatByte";

export const formatUsernamePreview = (
	username: string,
	maxLength = 20,
): string =>
	username.length > maxLength
		? `${username.slice(0, Math.max(4, maxLength - 4))}...`
		: username;

export const UserStatusLabel: FC<{
	status: UserListItem["status"];
	className?: string;
}> = ({ status, className }) => {
	const { t } = useTranslation();
	const tone = USER_STATUS_TONES[status] ?? USER_STATUS_TONES.disabled;

	return (
		<span
			data-slot="user-status"
			data-status={status}
			className={cn(
				"inline-flex items-center gap-1.5 text-[13px] font-semibold capitalize",
				tone.text,
				className,
			)}
		>
			<span
				aria-hidden="true"
				className={cn("size-1.5 shrink-0 rounded-full", tone.dot)}
			/>
			<span>{t(`status.${status}`)}</span>
		</span>
	);
};

export const UserSpeed: FC<{ user: UserListItem }> = ({ user }) => {
	const { t } = useTranslation();
	const upload =
		useDashboard((state) => state.liveUserStats[user.username]?.upload_speed) ??
		user.upload_speed ??
		0;
	const download =
		useDashboard(
			(state) => state.liveUserStats[user.username]?.download_speed,
		) ??
		user.download_speed ??
		0;
	if (upload === 0 && download === 0) {
		return <p className="text-start text-[13px] text-panel-text-muted">—</p>;
	}
	return (
		<div className="rb-stat-pair flex flex-col items-start gap-0.5 text-start text-[13px] font-medium leading-tight text-panel-text-secondary rb-tabular tabular-nums">
			<p
				dir="ltr"
				className="inline-flex w-fit items-center gap-1 [unicode-bidi:isolate]"
			>
				<ArrowUp
					aria-hidden="true"
					className="size-3 shrink-0 text-teal-700 dark:text-teal-400"
				/>
				<span className="sr-only">{t("usersTable.uploadSpeed")}: </span>
				<span>{formatBytes(upload)}/s</span>
			</p>
			<p
				dir="ltr"
				className="inline-flex w-fit items-center gap-1 [unicode-bidi:isolate]"
			>
				<ArrowDown
					aria-hidden="true"
					className="size-3 shrink-0 text-sky-700 dark:text-sky-400"
				/>
				<span className="sr-only">{t("usersTable.downloadSpeed")}: </span>
				<span>{formatBytes(download)}/s</span>
			</p>
		</div>
	);
};

export const UserPresence: FC<{ user: UserListItem }> = ({ user }) => {
	const isOnline = useDashboard(
		(state) => state.liveUserStats[user.username]?.is_online,
	);
	return <UserOnlineBadge isOnline={isOnline ?? user.is_online} />;
};

export const MobileUserOnlineDot: FC<{ user: UserListItem }> = ({ user }) => {
	const liveIsOnline = useDashboard(
		(state) => state.liveUserStats[user.username]?.is_online,
	);
	const isOnline = liveIsOnline ?? user.is_online;
	return (
		<span
			data-slot="user-mobile-online-dot"
			data-online={isOnline ? "true" : "false"}
			aria-hidden="true"
			className={cn(
				"inline-block size-2 shrink-0 rounded-full",
				isOnline
					? "bg-emerald-500 ring-2 ring-emerald-500/20 dark:bg-emerald-400"
					: "bg-panel-text-muted/45",
			)}
		/>
	);
};

export const MobileLifetimeDetail: FC<{
	totalUsedTraffic: number;
}> = ({ totalUsedTraffic }) => (
	<p className="truncate text-start text-[13px] font-medium rb-tabular tabular-nums text-panel-text">
		<span dir="ltr" className="inline-block [unicode-bidi:isolate]">
			{formatBytes(totalUsedTraffic)}
		</span>
	</p>
);

export const MobileUsageDetail: FC<{
	used: number;
	total: number | null;
}> = ({ used, total }) => (
	<p className="truncate text-start text-[13px] font-medium rb-tabular tabular-nums text-panel-text">
		<span dir="ltr" className="inline-block [unicode-bidi:isolate]">
			{formatUsagePair(used, total)}
		</span>
	</p>
);
