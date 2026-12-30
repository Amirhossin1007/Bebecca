import { ONLINE_ACTIVE_WINDOW_SECONDS } from "constants/online";
import { cn } from "lib/cn";
import type { FC } from "react";
import { useTranslation } from "react-i18next";
import {
	buildRelativeTimeParts,
	formatRelativeTimeParts,
	parseServerTimeToUnix,
} from "utils/dateFormatter";
import {
	formatLocalizedRelativeAgo,
	isPersianLanguage,
} from "utils/userFormatting";

type UserStatusProps = {
	lastOnline: string | null;
	isOnline?: boolean;
	withMargin?: boolean;
	compact?: boolean;
	className?: string;
};

export const OnlineStatus: FC<UserStatusProps> = ({
	lastOnline,
	isOnline = false,
	withMargin = true,
	compact = false,
	className,
}) => {
	const { t, i18n } = useTranslation();
	const isRTL = i18n.dir(i18n.language) === "rtl";
	const currentTimeInSeconds = Math.floor(Date.now() / 1000);
	const unixTime = parseServerTimeToUnix(lastOnline);
	const marginClass = withMargin ? "ms-2" : undefined;

	const timeDifferenceInSeconds = unixTime
		? currentTimeInSeconds - unixTime
		: null;

	const lang = i18n.resolvedLanguage || i18n.language || "en";
	const isFa = isPersianLanguage(lang);

	if (
		isOnline ||
		(unixTime &&
			timeDifferenceInSeconds !== null &&
			timeDifferenceInSeconds <= ONLINE_ACTIVE_WINDOW_SECONDS)
	) {
		return (
			<span
				className={cn(
					"inline-flex items-center gap-1 text-[13px] font-medium text-green-700 dark:text-emerald-400/90",
					marginClass,
					className,
				)}
			>
				{isFa ? t("onlineStatus.connected") : t("onlineStatus.online")}
			</span>
		);
	}

	if (!unixTime || timeDifferenceInSeconds === null) {
		return (
			<span
				className={cn(
					"inline-flex items-center gap-1 text-[13px] font-medium text-panel-text-muted",
					marginClass,
					className,
				)}
			>
				{t("onlineStatus.notConnectedYet")}
			</span>
		);
	}

	if (isFa) {
		if (timeDifferenceInSeconds < 60) {
			return (
				<span
					dir="rtl"
					className={cn(
						"inline-flex items-center text-[13px] font-medium text-panel-text-secondary [font-variant-numeric:normal] [font-feature-settings:normal]",
						marginClass,
						className,
					)}
				>
					{formatLocalizedRelativeAgo(timeDifferenceInSeconds, lang)}
				</span>
			);
		}
		return (
			<span
				dir="rtl"
				className={cn(
					"inline-flex items-center text-[13px] font-medium text-panel-text [font-variant-numeric:normal] [font-feature-settings:normal]",
					marginClass,
					className,
				)}
			>
				{formatLocalizedRelativeAgo(timeDifferenceInSeconds, lang)}
			</span>
		);
	}

	const parts = buildRelativeTimeParts(unixTime, currentTimeInSeconds);
	const formattedParts = formatRelativeTimeParts(parts, { compact });

	if (formattedParts.trim() === "") {
		return (
			<span
				className={cn(
					"inline-flex items-center gap-1 text-[13px] font-medium text-green-700 dark:text-emerald-400/90",
					marginClass,
					className,
				)}
			>
				{isFa ? t("onlineStatus.connected") : t("onlineStatus.online")}
			</span>
		);
	}

	return (
		<span
			dir={isRTL ? "rtl" : "ltr"}
			className={cn(
				"inline-flex flex-wrap items-center gap-1 text-[13px] font-medium text-panel-text",
				marginClass,
				className,
			)}
		>
			<span
				dir="ltr"
				className="rb-tabular tabular-nums [unicode-bidi:isolate]"
			>
				{formattedParts}
			</span>
			<span className="text-panel-text-secondary">{t("onlineStatus.ago")}</span>
		</span>
	);
};
