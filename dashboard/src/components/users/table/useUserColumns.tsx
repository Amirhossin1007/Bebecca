import { AppleEmojiText } from "components/common/AppleEmojiText";
import { TagChips } from "components/labels/TagChips";
import { OnlineStatus } from "components/OnlineStatus";
import type { DataTableColumn } from "components/ui";
import {
	UserAdminChip,
	UserExpiryCountdown,
	UserUsageBar,
} from "components/users";
import { resetStrategy } from "constants/UserSettings";
import { cn } from "lib/cn";
import { useMemo } from "react";
import { useTranslation } from "react-i18next";
import type { UserListItem } from "types/User";
import {
	LocalizedBytesText,
	LocalizedIdText,
} from "components/users/LocalizedNumber";
import {
	formatLocalizedDateTime,
	isPersianLanguage,
} from "utils/userFormatting";
import {
	MobileLifetimeDetail,
	MobileUserOnlineDot,
	UserSpeed,
	UserStatusLabel,
} from "./UserTableCells";

type UseUserColumnsOptions = {
	canViewTraffic: boolean;
	hasPrivilegedRole: boolean;
	onViewDetails: (user: UserListItem) => void;
};

export const useUserColumns = ({
	canViewTraffic,
	hasPrivilegedRole,
	onViewDetails,
}: UseUserColumnsOptions): DataTableColumn<UserListItem>[] => {
	const { t, i18n } = useTranslation();
	const lang = i18n.resolvedLanguage || i18n.language || "en";
	const isFa = isPersianLanguage(lang);
	const numDir = isFa ? "rtl" : "ltr";
	const numericClass = isFa
		? "[font-variant-numeric:normal] [font-feature-settings:normal]"
		: "rb-tabular tabular-nums";

	return useMemo<DataTableColumn<UserListItem>[]>(() => {
		const columns: DataTableColumn<UserListItem>[] = [
			{
				id: "username",
				menuLabel: t("usersTable.userColumn"),
				header: t("usersTable.userColumn"),
				accessor: "username",
				sortable: true,
				isPrimary: true,
				priority: "primary",
				minWidth: "160px",
				maxWidth: "240px",
				truncate: true,
				multiline: true,
				headerAlign: "start",
				cellAlign: "start",
				mobilePriority: 0,
				mobileMetaLabel: t("username"),
				cell: (user) => (
					<div className="flex min-w-0 flex-col items-start gap-0.5">
						<div className="flex max-w-full min-w-0 flex-row items-center gap-1.5">
							<MobileUserOnlineDot user={user} />
							<button
								type="button"
								onClick={(event) => {
									event.stopPropagation();
									onViewDetails(user);
								}}
								title={user.username}
								className="min-w-0 max-w-full cursor-pointer truncate rounded-sm text-start font-semibold text-panel-text transition-colors duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-panel-accent min-[769px]:hover:text-panel-accent"
							>
								<span
									dir="ltr"
									className="inline-block max-w-full truncate align-bottom [unicode-bidi:isolate]"
								>
									{user.username}
								</span>
							</button>
						</div>
						<div className="flex max-w-full min-w-0 flex-wrap items-center gap-x-2 gap-y-0.5 text-[11px] leading-tight text-panel-text-muted">
							<LocalizedIdText id={user.id} lang={lang} className="shrink-0" />
							{user.admin_username ? (
								<UserAdminChip
									adminUsername={user.admin_username}
									className="text-[11px] text-panel-text-muted"
								/>
							) : null}
							{!user.is_online && user.online_at ? (
								<OnlineStatus
									lastOnline={user.online_at}
									isOnline={false}
									withMargin={false}
									compact
									className="text-[11px] font-normal text-panel-text-muted"
								/>
							) : null}
						</div>
					</div>
				),
			},
			{
				id: "status",
				menuLabel: t("usersTable.statusAndExpire"),
				header: t("usersTable.statusAndExpire"),
				sortable: true,
				priority: "primary",
				minWidth: "110px",
				maxWidth: "152px",
				headerAlign: "start",
				cellAlign: "start",
				mobilePriority: 1,
				mobileMetaLabel: t("usersTable.statusAndExpire"),
				cell: (user) => (
					<div className="flex min-w-0 flex-col items-start gap-1">
						<UserStatusLabel status={user.status} pill />
						<UserExpiryCountdown expire={user.expire} status={user.status} />
					</div>
				),
			},
		];

		if (canViewTraffic) {
			columns.push({
				id: "used_traffic",
				menuLabel: t("usersTable.usageColumn"),
				header: t("usersTable.usageColumn"),
				sortable: true,
				priority: "primary",
				minWidth: "154px",
				maxWidth: "205px",
				headerAlign: "start",
				cellAlign: "start",
				mobileVisible: true,
				mobileSummary: true,
				mobilePriority: 2,
				mobileMetaLabel: t("usersTable.usageColumn"),
				cell: (user) => (
					<UserUsageBar
						variant="compact"
						used={user.used_traffic}
						total={user.data_limit}
						unlimitedLabel={t("unlimited")}
					/>
				),
			});
		}

		columns.push(
			{
				id: "service",
				menuLabel: t("usersView.fields.service"),
				header: t("usersTable.service"),
				accessor: (user) => user.service_name ?? t("usersTable.defaultService"),
				sortable: true,
				priority: "high",
				minWidth: "90px",
				maxWidth: "136px",
				headerAlign: "start",
				cellAlign: "start",
				truncate: true,
				tooltip: true,
				cell: (user) => (
					<p
						className={cn(
							"max-w-full truncate text-start text-[13px] font-medium",
							user.service_name ? "text-panel-text" : "text-panel-text-muted",
						)}
					>
						{user.service_name ? (
							<AppleEmojiText>{user.service_name}</AppleEmojiText>
						) : (
							t("usersTable.defaultService")
						)}
					</p>
				),
			},
			{
				id: "group",
				menuLabel: t("usersView.fields.group"),
				header: t("groups.group"),
				accessor: (user) => user.group?.name ?? "",
				priority: "medium",
				minWidth: "82px",
				maxWidth: "126px",
				headerAlign: "start",
				cellAlign: "start",
				truncate: true,
				tooltip: true,
				cell: (user) => (
					<p
						dir="auto"
						className={cn(
							"max-w-full truncate text-start text-[13px] font-medium [unicode-bidi:isolate]",
							user.group ? "text-panel-text" : "text-panel-text-muted",
						)}
					>
						{user.group ? (
							<AppleEmojiText>{user.group.name}</AppleEmojiText>
						) : (
							"—"
						)}
					</p>
				),
			},
			{
				id: "tags",
				menuLabel: t("usersView.fields.tags"),
				header: t("tags.title"),
				priority: "low",
				minWidth: "92px",
				maxWidth: "170px",
				headerAlign: "start",
				cellAlign: "start",
				cell: (user) => <TagChips tags={user.tags} limit={2} />,
			},
			{
				id: "created_at",
				menuLabel: t("usersView.fields.created_at"),
				header: t("usersTable.createdAt"),
				sortable: true,
				minWidth: "106px",
				maxWidth: "140px",
				headerAlign: "start",
				cellAlign: "start",
				cell: (user) => {
					const formatted = formatLocalizedDateTime(user.created_at, lang);
					return formatted ? (
						<span
							dir={numDir}
							className={cn(
								"inline-block truncate text-xs font-medium text-panel-text-secondary [unicode-bidi:isolate]",
								numericClass,
							)}
						>
							{formatted}
						</span>
					) : (
						<span className="text-panel-text-muted">—</span>
					);
				},
			},
			{
				id: "last_connection",
				menuLabel: t("usersView.fields.last_connection"),
				header: t("bulkActions.delete.lastOnline"),
				sortable: true,
				minWidth: "116px",
				maxWidth: "160px",
				headerAlign: "start",
				cellAlign: "start",
				cell: (user) => (
					<OnlineStatus
						lastOnline={user.online_at ?? null}
						isOnline={user.is_online}
						withMargin={false}
						compact
					/>
				),
			},
			{
				id: "id",
				menuLabel: t("usersView.fields.id"),
				header: t("usersTable.userId"),
				accessor: (user) => user.id,
				sortable: true,
				minWidth: "74px",
				headerAlign: "start",
				cellAlign: "start",
				cell: (user) => (
					<p
						className={cn(
							"text-start text-[13px] font-medium text-panel-text",
							numericClass,
						)}
					>
						<LocalizedIdText id={user.id} lang={lang} />
					</p>
				),
			},
		);

		if (canViewTraffic) {
			columns.push(
				{
					id: "speed",
					menuLabel: t("usersView.fields.speed"),
					header: t("usersTable.speed"),
					minWidth: "96px",
					maxWidth: "138px",
					headerAlign: "start",
					cellAlign: "start",
					cell: (user) => <UserSpeed user={user} />,
				},
				{
					id: "remaining_traffic",
					menuLabel: t("usersView.fields.remaining_traffic"),
					header: t("usersTable.remainingTraffic"),
					sortable: true,
					minWidth: "88px",
					maxWidth: "128px",
					headerAlign: "start",
					cellAlign: "start",
					cell: (user) => (
						<p
							className={cn(
								"text-start text-[13px] leading-none",
								numericClass,
								!user.data_limit
									? "font-semibold text-panel-text-muted"
									: "font-medium text-panel-text",
							)}
						>
							{!user.data_limit ? (
								<>
									<span aria-hidden="true">∞</span>
									<span className="sr-only">{t("unlimited")}</span>
								</>
							) : (
								<LocalizedBytesText
									bytes={Math.max(user.data_limit - user.used_traffic, 0)}
									decimals={2}
									lang={lang}
								/>
							)}
						</p>
					),
				},
				{
					id: "lifetime_used_traffic",
					menuLabel: t("usersView.fields.lifetime_used_traffic"),
					header: t("usersTable.lifetimeUsage"),
					sortable: true,
					minWidth: "88px",
					maxWidth: "126px",
					headerAlign: "start",
					cellAlign: "start",
					cell: (user) => (
						<MobileLifetimeDetail
							totalUsedTraffic={user.lifetime_used_traffic}
						/>
					),
				},
				{
					id: "data_limit_reset_strategy",
					menuLabel: t("usersView.fields.data_limit_reset_strategy"),
					header: t("userDialog.periodicUsageReset"),
					minWidth: "110px",
					maxWidth: "152px",
					headerAlign: "start",
					cellAlign: "start",
					cell: (user) => {
						const matched = resetStrategy.find(
							(item) =>
								item.value === (user.data_limit_reset_strategy ?? "no_reset"),
						);
						return (
							<span className="truncate text-xs font-medium text-panel-text-secondary">
								{matched
									? t(`userDialog.resetStrategy${matched.title}`)
									: t("userDialog.resetStrategyNo")}
							</span>
						);
					},
				},
			);
		}

		if (hasPrivilegedRole) {
			columns.push({
				id: "admin",
				menuLabel: t("usersView.fields.admin"),
				header: t("usersTable.admin"),
				sortable: true,
				minWidth: "108px",
				maxWidth: "150px",
				headerAlign: "start",
				cellAlign: "start",
				cell: (user) =>
					user.admin_username ? (
						<UserAdminChip adminUsername={user.admin_username} />
					) : (
						<span className="text-panel-text-muted">—</span>
					),
			});
		}

		return columns;
	}, [
		canViewTraffic,
		hasPrivilegedRole,
		lang,
		numDir,
		numericClass,
		onViewDetails,
		t,
	]);
};
