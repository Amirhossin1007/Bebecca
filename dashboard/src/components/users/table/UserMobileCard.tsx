import { AppleEmojiText } from "components/common/AppleEmojiText";
import { type DataTableRowAction, RowActionsMenu } from "components/ui";
import { Checkbox } from "components/ui/checkbox";
import { UserExpiryCountdown, UserUsageBar } from "components/users";
import { cn } from "lib/cn";
import { ChevronRight } from "lucide-react";
import { type FC, memo } from "react";
import { useTranslation } from "react-i18next";
import type { UserListItem } from "types/User";
import { toMenuItems } from "./UserRowActionButtons";
import { MobileUserOnlineDot, UserStatusLabel } from "./UserTableCells";

type UserMobileCardProps = {
	user: UserListItem;
	selected: boolean;
	inspected: boolean;
	canViewTraffic: boolean;
	getRowActions: (user: UserListItem) => DataTableRowAction<UserListItem>[];
	onSelectChange: (username: string, checked: boolean) => void;
	onInspect: (user: UserListItem) => void;
};

const UserMobileCardInner: FC<UserMobileCardProps> = ({
	user,
	selected,
	inspected,
	canViewTraffic,
	getRowActions,
	onSelectChange,
	onInspect,
}) => {
	const { t } = useTranslation();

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
			<div className="flex items-start gap-1.5 px-2 py-2.5">
				<label className="mt-0.5 flex size-11 shrink-0 cursor-pointer touch-manipulation items-center justify-center rounded-[10px]">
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
					className="flex min-h-11 min-w-0 flex-1 cursor-pointer touch-manipulation flex-col gap-2 rounded-[10px] px-1 py-0.5 text-start select-none active:scale-[0.99] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-panel-accent"
				>
					<div className="flex w-full min-w-0 items-center justify-between gap-2">
						<div className="flex min-w-0 flex-1 items-center gap-1.5">
							<MobileUserOnlineDot user={user} />
							<span
								dir="ltr"
								title={user.username.length > 20 ? user.username : undefined}
								className="min-w-0 truncate text-sm font-semibold text-panel-text [unicode-bidi:isolate]"
							>
								{user.username}
							</span>
						</div>
						<ChevronRight
							aria-hidden="true"
							className="size-4 shrink-0 text-panel-text-muted rtl:rotate-180"
						/>
					</div>

					<div className="flex w-full min-w-0 flex-wrap items-center justify-between gap-x-2 gap-y-0.5 text-xs">
						<UserStatusLabel
							status={user.status}
							className="shrink-0 text-xs"
						/>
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

					<div className="flex w-full min-w-0 items-center gap-3 pt-0.5">
						{canViewTraffic ? (
							<div className="min-w-0 flex-1">
								<UserUsageBar
									variant="compact"
									used={user.used_traffic}
									total={user.data_limit}
									unlimitedLabel={t("unlimited")}
								/>
							</div>
						) : null}
						<div className="shrink-0">
							<UserExpiryCountdown expire={user.expire} status={user.status} />
						</div>
					</div>
				</button>

				<div className="mt-0.5 shrink-0">
					<RowActionsMenu
						nativeTooltip
						actions={() => toMenuItems(getRowActions(user), user)}
						hasActions
						label={t("actions")}
					/>
				</div>
			</div>
		</article>
	);
};

export const UserMobileCard = memo(UserMobileCardInner);
