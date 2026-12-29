import { AppleEmojiText } from "components/common/AppleEmojiText";
import { TagChips } from "components/labels/TagChips";
import { OnlineStatus } from "components/OnlineStatus";
import type { DataTableColumn } from "components/ui";
import {
	UserAdminChip,
	UserExpiryCountdown,
	UserUsageBar,
} from "components/users";
import { cn } from "lib/cn";
import { useMemo } from "react";
import { useTranslation } from "react-i18next";
import type { UserListItem } from "types/User";
import { formatBytes } from "utils/formatByte";
import {
	MobileLifetimeDetail,
	MobileUsageDetail,
	MobileUserOnlineDot,
	UserPresence,
	UserSpeed,
	UserStatusLabel,
} from "./UserTableCells";

type UseUserColumnsOptions = {
	canOpenUserDialog: boolean;
	canViewTraffic: boolean;
	hasPrivilegedRole: boolean;
};

export const useUserColumns = ({
	canOpenUserDialog,
	canViewTraffic,
	hasPrivilegedRole,
}: UseUserColumnsOptions): DataTableColumn<UserListItem>[] => {
	const { t } = useTranslation();

	return useMemo<DataTableColumn<UserListItem>[]>(() => {
		const columns: DataTableColumn<UserListItem>[] = [
			{
				id: "online",
				menuLabel: t("usersTable.online"),
				header: t("usersTable.online"),
				sortable: true,
				priority: "high",
				width: "76px",
				minWidth: "72px",
				maxWidth: "84px",
				headerAlign: "start",
				cellAlign: "start",
				mobileVisible: false,
				mobilePriority: 1,
				mobileMetaLabel: t("usersTable.online"),
				cell: (user) => <UserPresence user={user} />,
			},
			{
				id: "username",
				menuLabel: t("username"),
				header: t("username"),
				accessor: "username",
				sortable: true,
				isPrimary: true,
				priority: "primary",
				minWidth: "140px",
				maxWidth: "210px",
				truncate: true,
				tooltip: true,
				multiline: true,
				headerAlign: "start",
				cellAlign: "start",
				mobilePriority: 0,
				mobileMetaLabel: t("username"),
				cell: (user) => (
					<div className="flex min-w-0 flex-col items-start gap-0.5">
						<div className="flex max-w-full min-w-0 flex-row items-center gap-1.5">
							<MobileUserOnlineDot user={user} />
							<p
								className={cn(
									canOpenUserDialog &&
										"transition-colors duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] min-[769px]:hover:text-panel-accent",
									"max-w-full min-w-0 truncate text-start font-semibold text-panel-text",
								)}
							>
								<span
									dir="ltr"
									className="inline-block max-w-full truncate align-bottom [unicode-bidi:isolate]"
								>
									{user.username}
								</span>
							</p>
						</div>
						<UserAdminChip
							adminUsername={user.admin_username}
							className="max-md:hidden"
						/>
						<UserStatusLabel
							status={user.status}
							className="text-xs md:hidden"
						/>
					</div>
				),
			},
			{
				id: "id",
				menuLabel: t("usersTable.userId"),
				header: t("usersTable.userId"),
				accessor: (user) => user.id,
				sortable: true,
				headerAlign: "start",
				cellAlign: "start",
				mobileVisible: false,
				cell: (user) => (
					<p className="text-start text-[13px] font-medium rb-tabular tabular-nums text-panel-text">
						<span dir="ltr" className="inline-block [unicode-bidi:isolate]">
							{user.id}
						</span>
					</p>
				),
			},
			{
				id: "status",
				menuLabel: t("status"),
				header: t("usersTable.status"),
				sortable: true,
				priority: "high",
				headerAlign: "start",
				cellAlign: "start",
				mobilePriority: 2,
				mobileMetaLabel: t("usersTable.status"),
				cell: (user) => <UserStatusLabel status={user.status} />,
			},
			{
				id: "service",
				menuLabel: t("usersTable.service"),
				header: t("usersTable.service"),
				accessor: (user) => user.service_name ?? t("usersTable.defaultService"),
				sortable: true,
				priority: "high",
				maxWidth: "150px",
				headerAlign: "start",
				cellAlign: "start",
				truncate: true,
				tooltip: true,
				mobilePriority: 3,
				mobileVisible: true,
				mobileMetaLabel: t("usersTable.service"),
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
				menuLabel: t("groups.group"),
				header: t("groups.group"),
				accessor: (user) => user.group?.name ?? "",
				priority: "medium",
				maxWidth: "136px",
				headerAlign: "start",
				cellAlign: "start",
				truncate: true,
				tooltip: true,
				mobilePriority: 4,
				mobileVisible: true,
				mobileMetaLabel: t("groups.group"),
				cell: (user) => (
					<p
						className={cn(
							"max-w-full truncate text-start text-[13px] font-medium",
							user.group ? "text-panel-text" : "text-panel-text-muted",
						)}
					>
						{user.group ? (
							<AppleEmojiText>{user.group.name}</AppleEmojiText>
						) : (
							"–"
						)}
					</p>
				),
			},
			{
				id: "tags",
				menuLabel: t("tags.title"),
				header: t("tags.title"),
				priority: "low",
				maxWidth: "200px",
				headerAlign: "start",
				cellAlign: "start",
				mobilePriority: 5,
				mobileVisible: true,
				mobileMetaLabel: t("tags.title"),
				mobileDetailCell: (user) => <TagChips tags={user.tags} limit={12} />,
				cell: (user) => <TagChips tags={user.tags} limit={2} />,
			},
		];

		if (canViewTraffic) {
			columns.push(
				{
					id: "used_traffic",
					menuLabel: t("usersTable.traffic"),
					header: t("usersTable.traffic"),
					sortable: true,
					priority: "high",
					minWidth: "176px",
					maxWidth: "230px",
					headerAlign: "start",
					cellAlign: "start",
					mobileVisible: true,
					mobileSummary: true,
					mobilePriority: 4,
					mobileMetaLabel: t("usersTable.traffic"),
					mobileDetailCell: (user) => (
						<MobileUsageDetail
							used={user.used_traffic}
							total={user.data_limit}
						/>
					),
					cell: (user) => (
						<UserUsageBar
							variant="compact"
							used={user.used_traffic}
							total={user.data_limit}
							unlimitedLabel={t("unlimited")}
						/>
					),
				},
				{
					id: "speed",
					menuLabel: t("usersTable.speed"),
					header: t("usersTable.speed"),
					priority: "high",
					headerAlign: "start",
					cellAlign: "start",
					mobileVisible: true,
					mobilePriority: 5,
					mobileMetaLabel: t("usersTable.speed"),
					cell: (user) => <UserSpeed user={user} />,
				},
				{
					id: "remaining_traffic",
					menuLabel: t("usersTable.remainingTraffic"),
					header: t("usersTable.remainingTraffic"),
					sortable: true,
					priority: "high",
					headerAlign: "start",
					cellAlign: "start",
					mobileVisible: true,
					mobilePriority: 6,
					mobileMetaLabel: t("usersTable.remainingTraffic"),
					cell: (user) => (
						<p
							className={cn(
								"text-start leading-none rb-tabular tabular-nums",
								!user.data_limit
									? "text-[13px] font-semibold text-panel-text-muted"
									: "text-[13px] font-medium text-panel-text",
							)}
						>
							<span dir="ltr" className="inline-block [unicode-bidi:isolate]">
								{!user.data_limit ? (
									<>
										<span aria-hidden="true">∞</span>
										<span className="sr-only">{t("unlimited")}</span>
									</>
								) : (
									formatBytes(Math.max(user.data_limit - user.used_traffic, 0))
								)}
							</span>
						</p>
					),
				},
				{
					id: "lifetime_used_traffic",
					menuLabel: t("usersTable.lifetimeUsage"),
					header: t("usersTable.lifetimeUsage"),
					sortable: true,
					priority: "high",
					headerAlign: "start",
					cellAlign: "start",
					mobileVisible: true,
					mobilePriority: 7,
					mobileMetaLabel: t("usersTable.lifetimeUsage"),
					cell: (user) => (
						<MobileLifetimeDetail
							totalUsedTraffic={user.lifetime_used_traffic}
						/>
					),
				},
			);
		}

		columns.push({
			id: "expire",
			menuLabel: t("usersTable.expire"),
			header: t("usersTable.expire"),
			sortable: true,
			priority: "high",
			headerAlign: "start",
			cellAlign: "start",
			mobileVisible: true,
			mobilePriority: 8,
			mobileMetaLabel: t("usersTable.expire"),
			cell: (user) => (
				<UserExpiryCountdown expire={user.expire} status={user.status} />
			),
		});

		if (hasPrivilegedRole) {
			columns.push({
				id: "admin",
				menuLabel: t("usersTable.admin"),
				header: t("usersTable.admin"),
				sortable: true,
				desktopVisible: false,
				mobileVisible: true,
				mobilePriority: 9,
				mobileMetaLabel: t("usersTable.admin"),
				cell: (user) => <UserAdminChip adminUsername={user.admin_username} />,
			});
		}

		columns.push({
			id: "last_connection",
			header: t("bulkActions.delete.lastOnline"),
			sortable: true,
			desktopVisible: false,
			mobileVisible: true,
			mobilePriority: 10,
			mobileMetaLabel: t("bulkActions.delete.lastOnline"),
			cell: (user) => (
				<OnlineStatus
					lastOnline={user.online_at ?? null}
					isOnline={user.is_online}
					withMargin={false}
					compact
				/>
			),
		});

		return columns;
	}, [canOpenUserDialog, canViewTraffic, hasPrivilegedRole, t]);
};
