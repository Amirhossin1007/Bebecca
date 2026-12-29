import { AppleEmojiText } from "components/common/AppleEmojiText";
import { TagChips } from "components/labels/TagChips";
import { OnlineStatus } from "components/OnlineStatus";
import { type DataTableRowAction, RowActionsMenu } from "components/ui";
import { Checkbox } from "components/ui/checkbox";
import {
	UserAdminChip,
	UserExpiryCountdown,
	UserUsageBar,
} from "components/users";
import { resetStrategy } from "constants/UserSettings";
import { useDashboard } from "contexts/DashboardContext";
import { cn } from "lib/cn";
import { ChevronDown, Eye } from "lucide-react";
import { type FC, memo, type ReactNode, useState } from "react";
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
	toMenuItems,
	USER_MENU_SECTION_PRIORITY,
} from "./UserRowActionButtons";
import {
	MobileUserOnlineDot,
	UserSpeed,
	UserStatusLabel,
} from "./UserTableCells";
import type { UserViewFieldId } from "./userViewPreferences";

type UserMobileCardProps = {
	user: UserListItem;
	selected: boolean;
	inspected: boolean;
	canViewTraffic: boolean;
	mobileExpandedFields: UserViewFieldId[];
	getRowActions: (user: UserListItem) => DataTableRowAction<UserListItem>[];
	onSelectChange: (username: string, checked: boolean) => void;
	onInspect: (user: UserListItem) => void;
};

const renderMobileFieldValue = (
	fieldId: UserViewFieldId,
	user: UserListItem,
	lang: string,
	t: (key: string) => string,
): ReactNode => {
	const numDir = isPersianLanguage(lang) ? "rtl" : "ltr";
	switch (fieldId) {
		case "service":
			return user.service_name ? (
				<AppleEmojiText>{user.service_name}</AppleEmojiText>
			) : (
				t("usersTable.defaultService")
			);
		case "speed":
			return <UserSpeed user={user} inline />;
		case "remaining_traffic":
			return !user.data_limit ? (
				t("unlimited")
			) : (
				<LocalizedBytesText
					bytes={Math.max(user.data_limit - user.used_traffic, 0)}
					decimals={2}
					lang={lang}
				/>
			);
		case "group":
			return user.group ? (
				<span dir="auto" className="[unicode-bidi:isolate]">
					<AppleEmojiText>{user.group.name}</AppleEmojiText>
				</span>
			) : (
				"—"
			);
		case "tags":
			return <TagChips tags={user.tags} limit={6} />;
		case "lifetime_used_traffic":
			return (
				<LocalizedBytesText
					bytes={user.lifetime_used_traffic}
					decimals={2}
					lang={lang}
				/>
			);
		case "created_at": {
			const isFa = isPersianLanguage(lang);
			return (
				<span
					dir={numDir}
					className={cn(
						"[unicode-bidi:isolate]",
						isFa
							? "[font-variant-numeric:normal] [font-feature-settings:normal]"
							: "rb-tabular tabular-nums",
					)}
				>
					{formatLocalizedDateTime(user.created_at, lang) ?? "—"}
				</span>
			);
		}
		case "last_connection":
			return (
				<OnlineStatus
					lastOnline={user.online_at ?? null}
					isOnline={user.is_online}
					withMargin={false}
					compact
				/>
			);
		case "data_limit_reset_strategy": {
			const matched = resetStrategy.find(
				(item) => item.value === (user.data_limit_reset_strategy ?? "no_reset"),
			);
			return matched
				? t(`userDialog.resetStrategy${matched.title}`)
				: t("userDialog.resetStrategyNo");
		}
		case "admin":
			return user.admin_username ? (
				<UserAdminChip adminUsername={user.admin_username} />
			) : (
				"—"
			);
		case "id":
			return <LocalizedIdText id={user.id} lang={lang} />;
	}
};

const UserMobileCardInner: FC<UserMobileCardProps> = ({
	user,
	selected,
	inspected,
	canViewTraffic,
	mobileExpandedFields,
	getRowActions,
	onSelectChange,
	onInspect,
}) => {
	const { t, i18n } = useTranslation();
	const lang = i18n.resolvedLanguage || i18n.language || "en";
	const [expanded, setExpanded] = useState(false);
	const liveStats = useDashboard((state) => state.liveUserStats[user.id]);
	const upload = liveStats?.upload_speed ?? user.upload_speed ?? 0;
	const download = liveStats?.download_speed ?? user.download_speed ?? 0;
	const hasSpeed = canViewTraffic && (upload > 0 || download > 0);
	const hasExtraFields = mobileExpandedFields.length > 0;

	return (
		<article
			data-slot="user-mobile-card"
			data-selected={selected ? "true" : undefined}
			data-inspected={inspected ? "true" : undefined}
			className={cn(
				"overflow-hidden rounded-[18px] border bg-panel-surface transition-[border-color,background-color] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)]",
				selected
					? "border-panel-accent bg-panel-accent/[0.04]"
					: inspected
						? "border-panel-border-strong bg-panel-elevated/30"
						: "border-panel-border",
			)}
		>
			<div className="flex items-center gap-1 px-1.5 pt-1.5">
				<label className="flex size-11 shrink-0 cursor-pointer touch-manipulation items-center justify-center rounded-[10px]">
					<Checkbox
						checked={selected}
						onCheckedChange={(checked) =>
							onSelectChange(user.username, checked === true)
						}
						aria-label={t("selectRow")}
					/>
				</label>

				<button
					type="button"
					onClick={() => onInspect(user)}
					className="flex min-h-11 min-w-0 flex-1 cursor-pointer touch-manipulation items-center gap-1.5 rounded-[10px] px-1 text-start select-none active:scale-[0.99] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-panel-accent"
				>
					<MobileUserOnlineDot user={user} />
					<span
						dir="ltr"
						title={user.username}
						className="min-w-0 flex-1 truncate text-start text-sm font-semibold text-panel-text [unicode-bidi:isolate]"
					>
						{user.username}
					</span>
				</button>

				<div className="flex shrink-0 flex-row items-center gap-0">
					<button
						type="button"
						aria-label={t("usersTable.viewDetails")}
						title={t("usersTable.viewDetails")}
						onClick={(event) => {
							event.stopPropagation();
							onInspect(user);
						}}
						className="inline-flex size-11 cursor-pointer touch-manipulation items-center justify-center rounded-[10px] text-panel-text-secondary transition-[background-color,color,transform] duration-150 active:scale-[0.96] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-panel-accent min-[769px]:hover:bg-panel-elevated min-[769px]:hover:text-panel-text"
					>
						<Eye aria-hidden="true" className="size-4" />
					</button>
					<RowActionsMenu
						nativeTooltip
						sectionPriority={USER_MENU_SECTION_PRIORITY}
						actions={() => toMenuItems(getRowActions(user), user)}
						hasActions
						label={t("actions")}
					/>
				</div>
			</div>

			<button
				type="button"
				onClick={() => onInspect(user)}
				className="flex w-full min-w-0 cursor-pointer touch-manipulation flex-col gap-2 px-3 pb-2.5 pt-0.5 text-start select-none active:bg-panel-elevated/30 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-inset focus-visible:ring-panel-accent"
			>
				<div className="flex w-full min-w-0 flex-wrap items-center justify-between gap-x-2 gap-y-1 text-xs">
					<UserStatusLabel status={user.status} pill className="shrink-0" />
					{user.service_name ? (
						<span className="max-w-full min-w-0 truncate text-end font-medium text-panel-text-secondary">
							<AppleEmojiText>{user.service_name}</AppleEmojiText>
						</span>
					) : (
						<span className="max-w-full min-w-0 truncate text-end text-panel-text-muted">
							{t("usersTable.defaultService")}
						</span>
					)}
				</div>

				{canViewTraffic ? (
					<div className="w-full min-w-0 pt-0.5">
						<UserUsageBar
							variant="compact"
							used={user.used_traffic}
							total={user.data_limit}
							unlimitedLabel={t("unlimited")}
						/>
					</div>
				) : null}

				<div className="flex w-full min-w-0 flex-wrap items-center justify-between gap-2 pt-0.5">
					<div className="shrink-0">
						<UserExpiryCountdown expire={user.expire} status={user.status} />
					</div>
					{hasSpeed ? (
						<div className="inline-flex w-fit rounded-[8px] bg-panel-elevated/60 px-2 py-0.5">
							<UserSpeed user={user} inline />
						</div>
					) : null}
				</div>
			</button>

			{hasExtraFields ? (
				<div className="border-t border-panel-border/60">
					<button
						type="button"
						aria-expanded={expanded}
						onClick={() => setExpanded((prev) => !prev)}
						className="flex min-h-11 w-full cursor-pointer touch-manipulation items-center justify-between px-3.5 text-xs font-medium text-panel-text-secondary transition-colors active:bg-panel-elevated/60"
					>
						<span>
							{t(
								expanded
									? "usersTable.mobileDetailsCollapse"
									: "usersTable.mobileDetailsExpand",
							)}
						</span>
						<ChevronDown
							aria-hidden="true"
							className={cn(
								"size-4 shrink-0 text-panel-text-muted transition-transform duration-180 ease-[cubic-bezier(0.23,1,0.32,1)]",
								expanded && "rotate-180",
							)}
						/>
					</button>
					<div
						className={cn(
							"grid overflow-hidden transition-[grid-template-rows] duration-180 ease-[cubic-bezier(0.23,1,0.32,1)] motion-reduce:transition-none",
							expanded ? "grid-rows-[1fr]" : "grid-rows-[0fr]",
						)}
					>
						<div className="min-h-0 overflow-hidden">
							<dl className="m-0 grid grid-cols-2 gap-x-3 gap-y-2 border-t border-panel-border/50 bg-panel-elevated/20 px-3.5 py-2.5 text-xs">
								{mobileExpandedFields.map((fieldId) => (
									<div key={fieldId} className="flex min-w-0 flex-col gap-0.5">
										<dt className="truncate text-[11px] font-medium text-panel-text-muted">
											{t(`usersView.fields.${fieldId}`)}
										</dt>
										<dd className="m-0 min-w-0 truncate font-medium text-panel-text">
											{renderMobileFieldValue(fieldId, user, lang, t)}
										</dd>
									</div>
								))}
							</dl>
						</div>
					</div>
				</div>
			) : null}
		</article>
	);
};

export const UserMobileCard = memo(UserMobileCardInner);
