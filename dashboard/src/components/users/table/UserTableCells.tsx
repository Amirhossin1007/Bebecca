import { OnlineStatus } from "components/OnlineStatus";
import { UserOnlineBadge } from "components/users";
import {
	LocalizedBytesText,
	LocalizedSpeedText,
	LocalizedUsagePairText,
} from "components/users/LocalizedNumber";
import { USER_STATUS_TONES } from "components/users/userColors";
import { useDashboard } from "contexts/DashboardContext";
import { cn } from "lib/cn";
import { ArrowDown, ArrowUp } from "lucide-react";
import { type FC, memo } from "react";
import { useTranslation } from "react-i18next";
import type { UserListItem } from "types/User";

export const UserStatusLabel: FC<{
	status: UserListItem["status"];
	pill?: boolean;
	className?: string;
}> = memo(({ status, pill = false, className }) => {
	const { t } = useTranslation();
	const tone = USER_STATUS_TONES[status] ?? USER_STATUS_TONES.disabled;

	return (
		<span
			data-slot="user-status"
			data-status={status}
			className={cn(
				"inline-flex w-fit items-center gap-1.5 whitespace-nowrap font-semibold capitalize",
				pill
					? cn("rounded-[10px] px-2 py-0.5 text-xs", tone.pill)
					: cn("text-[13px]", tone.text),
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
});

export const UserSpeed: FC<{
	user: UserListItem;
	inline?: boolean;
	className?: string;
}> = memo(({ user, inline = false, className }) => {
	const { t, i18n } = useTranslation();
	const lang = i18n.resolvedLanguage || i18n.language || "en";
	const liveUpload = useDashboard(
		(state) => state.liveUserStats[user.id]?.upload_speed,
	);
	const liveDownload = useDashboard(
		(state) => state.liveUserStats[user.id]?.download_speed,
	);
	const upload = liveUpload ?? user.upload_speed ?? 0;
	const download = liveDownload ?? user.download_speed ?? 0;
	if (upload === 0 && download === 0) {
		return (
			<p
				className={cn(
					"text-start text-[13px] text-panel-text-muted",
					className,
				)}
			>
				—
			</p>
		);
	}
	return (
		<div
			className={cn(
				"rb-stat-pair flex items-start text-start text-xs font-medium leading-tight text-panel-text-secondary rb-tabular tabular-nums",
				inline ? "flex-row flex-wrap gap-x-2.5 gap-y-0.5" : "flex-col gap-0.5",
				className,
			)}
		>
			<p className="inline-flex w-fit items-center gap-1 whitespace-nowrap">
				<ArrowUp
					aria-hidden="true"
					className="size-3 shrink-0 text-green-700 dark:text-panel-success"
				/>
				<span className="sr-only">{t("usersTable.uploadSpeed")}: </span>
				<LocalizedSpeedText bytesPerSecond={upload} lang={lang} />
			</p>
			<p className="inline-flex w-fit items-center gap-1 whitespace-nowrap">
				<ArrowDown
					aria-hidden="true"
					className="size-3 shrink-0 text-cyan-800 dark:text-panel-info"
				/>
				<span className="sr-only">{t("usersTable.downloadSpeed")}: </span>
				<LocalizedSpeedText bytesPerSecond={download} lang={lang} />
			</p>
		</div>
	);
});

export const UserPresence: FC<{ user: UserListItem }> = memo(({ user }) => {
	const isOnline = useDashboard(
		(state) => state.liveUserStats[user.id]?.is_online,
	);
	return <UserOnlineBadge isOnline={isOnline ?? user.is_online} />;
});

export const UserConnectionMeta: FC<{ user: UserListItem }> = memo(
	({ user }) => {
		const liveIsOnline = useDashboard(
			(state) => state.liveUserStats[user.id]?.is_online,
		);
		const isOnline = liveIsOnline ?? user.is_online;
		return (
			<OnlineStatus
				lastOnline={user.online_at ?? null}
				isOnline={isOnline}
				withMargin={false}
				compact
				className={cn(
					"text-[11px] leading-tight",
					isOnline ? "font-medium" : "font-normal text-panel-text-muted",
				)}
			/>
		);
	},
);

export const MobileUserOnlineDot: FC<{ user: UserListItem }> = memo(
	({ user }) => {
		const liveIsOnline = useDashboard(
			(state) => state.liveUserStats[user.id]?.is_online,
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
						? "bg-green-600 ring-2 ring-green-600/20 dark:bg-panel-success dark:ring-panel-success/20"
						: "bg-panel-text-muted/45",
				)}
			/>
		);
	},
);

export const MobileLifetimeDetail: FC<{
	totalUsedTraffic: number;
}> = memo(({ totalUsedTraffic }) => {
	const { i18n } = useTranslation();
	const lang = i18n.resolvedLanguage || i18n.language || "en";
	return (
		<p className="truncate text-start text-[13px] font-medium text-panel-text rb-tabular tabular-nums">
			<LocalizedBytesText bytes={totalUsedTraffic} decimals={2} lang={lang} />
		</p>
	);
});

export const MobileUsageDetail: FC<{
	used: number;
	total: number | null;
}> = memo(({ used, total }) => {
	const { i18n } = useTranslation();
	const lang = i18n.resolvedLanguage || i18n.language || "en";
	return (
		<p className="truncate text-start text-[13px] font-medium text-panel-text rb-tabular tabular-nums">
			<LocalizedUsagePairText used={used} total={total} lang={lang} />
		</p>
	);
});
