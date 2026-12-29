import { AppleEmojiText } from "components/common/AppleEmojiText";
import {
	type DataTableColumn,
	type DataTableRowAction,
	RowActionsMenu,
} from "components/ui";
import { Checkbox } from "components/ui/checkbox";
import { toast } from "components/ui/sonner";
import { UserExpiryCountdown, UserUsageBar } from "components/users";
import { cn } from "lib/cn";
import { ChevronDown, Copy, Link2, QrCode } from "lucide-react";
import { type FC, memo, useMemo, useRef } from "react";
import { useTranslation } from "react-i18next";
import type { UserListItem } from "types/User";
import { copyTextToClipboard } from "utils/clipboard";
import { generateUserLinks } from "utils/userLinks";
import { UserExpandedPanel } from "./UserExpandedPanel";
import { useExpandPresence } from "./ExpandReveal";
import { toMenuItems } from "./UserRowActionButtons";
import { MobileUserOnlineDot, UserStatusLabel } from "./UserTableCells";

const EMPTY_ROW_ACTIONS: DataTableRowAction<UserListItem>[] = [];

type UserMobileCardProps = {
	user: UserListItem;
	columns: DataTableColumn<UserListItem>[];
	selected: boolean;
	expanded: boolean;
	canViewTraffic: boolean;
	linkTemplates?: Record<string, string[]>;
	rowActions?: DataTableRowAction<UserListItem>[];
	getRowActions?: (user: UserListItem) => DataTableRowAction<UserListItem>[];
	canEdit?: boolean;
	canDelete?: boolean;
	onSelectChange: (username: string, checked: boolean) => void;
	onToggleExpand: (username: string) => void;
	onEdit?: (user: UserListItem) => void;
	onDelete?: (user: UserListItem) => Promise<void>;
	onRequestDelete?: (user: UserListItem) => void;
	onOpenQr: (links: string[], subLink: string, username: string) => void;
};

const formatLink = (link?: string | null) => {
	if (!link) return "";
	return link.startsWith("/") ? window.location.origin + link : link;
};

const UserMobileCardInner: FC<UserMobileCardProps> = ({
	user,
	columns,
	selected,
	expanded,
	canViewTraffic,
	linkTemplates,
	rowActions,
	getRowActions,
	canEdit,
	canDelete,
	onSelectChange,
	onToggleExpand,
	onEdit,
	onDelete,
	onRequestDelete,
	onOpenQr,
}) => {
	const { t } = useTranslation();

	const lastActionsRef = useRef<DataTableRowAction<UserListItem>[]>([]);

	const resolvedRowActions = useMemo<DataTableRowAction<UserListItem>[]>(() => {
		if (!expanded) return lastActionsRef.current;
		let computed: DataTableRowAction<UserListItem>[];
		if (getRowActions) {
			computed = getRowActions(user);
		} else if (rowActions && rowActions.length > 0) {
			computed = rowActions;
		} else {
			const subscriptionLink = formatLink(user.subscription_url);
			const configLinks = generateUserLinks(user, linkTemplates);
			computed = [
				{
					id: "copy-subscription",
					section: "access",
					label: t("usersTable.copyLink"),
					icon: <Link2 className="size-4" />,
					disabled: !subscriptionLink,
					onClick: () => {
						void copyTextToClipboard(subscriptionLink)
							.then(() =>
								toast.success(t("usersTable.subscriptionCopied"), {
									duration: 1800,
								}),
							)
							.catch(() =>
								toast.error(t("usersTable.copyFailed"), { duration: 1800 }),
							);
					},
				},
				{
					id: "copy-configs",
					section: "access",
					label: t("usersTable.copyConfigs"),
					icon: <Copy className="size-4" />,
					disabled: configLinks.length === 0,
					onClick: () => {
						void copyTextToClipboard(configLinks.join("\n"))
							.then(() =>
								toast.success(t("usersTable.configsCopied"), {
									duration: 1800,
								}),
							)
							.catch(() =>
								toast.error(t("usersTable.copyFailed"), { duration: 1800 }),
							);
					},
				},
				{
					id: "qr",
					section: "access",
					label: t("usersTable.qrCode"),
					icon: <QrCode className="size-4" />,
					onClick: () => onOpenQr(configLinks, subscriptionLink, user.username),
				},
			];
		}
		lastActionsRef.current = computed;
		return computed;
	}, [expanded, getRowActions, linkTemplates, onOpenQr, rowActions, t, user]);

	const canTriggerEdit = Boolean(onEdit && (canEdit ?? true));
	const canTriggerDelete = Boolean(
		(onRequestDelete || onDelete) && (canDelete ?? true),
	);
	const {
		mounted: expandMounted,
		revealed: expandRevealed,
		handleTransitionEnd: handleExpandTransitionEnd,
	} = useExpandPresence(expanded, 180);

	return (
		<article
			data-slot="user-mobile-card"
			data-selected={selected ? "true" : undefined}
			data-expanded={expanded ? "true" : undefined}
			className={cn(
				"overflow-hidden rounded-[18px] border bg-panel-surface transition-[border-color,background-color] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)]",
				selected
					? "border-panel-accent bg-panel-accent/[0.04]"
					: expanded
						? "border-panel-border-strong"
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
					aria-expanded={expanded}
					onClick={() => onToggleExpand(user.username)}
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
						<ChevronDown
							aria-hidden="true"
							className={cn(
								"size-4 shrink-0 text-panel-text-muted transition-transform duration-150 ease-[cubic-bezier(0.23,1,0.32,1)]",
								expanded && "rotate-180",
							)}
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
						actions={() =>
							toMenuItems(
								getRowActions
									? getRowActions(user)
									: (rowActions ?? EMPTY_ROW_ACTIONS),
								user,
							)
						}
						hasActions={
							getRowActions
								? true
								: Boolean(rowActions && rowActions.length > 0)
						}
						label={t("actions")}
					/>
				</div>
			</div>

			{expandMounted ? (
				<div
					inert={!expanded || undefined}
					onTransitionEnd={(event) => {
						if (event.propertyName === "grid-template-rows") {
							handleExpandTransitionEnd(event.target === event.currentTarget);
						}
					}}
					className={cn(
						"grid overflow-hidden transition-[grid-template-rows] duration-[180ms] ease-[cubic-bezier(0.23,1,0.32,1)] motion-reduce:transition-none",
						expandRevealed ? "grid-rows-[1fr]" : "grid-rows-[0fr]",
					)}
				>
					<div className="min-h-0 overflow-hidden">
						<UserExpandedPanel
							user={user}
							columns={columns}
							rowActions={resolvedRowActions}
							variant="mobile"
							onEdit={canTriggerEdit && onEdit ? () => onEdit(user) : undefined}
							onRequestDelete={
								canTriggerDelete && onRequestDelete
									? () => onRequestDelete(user)
									: undefined
							}
							onDelete={
								canTriggerDelete && onDelete ? () => onDelete(user) : undefined
							}
						/>
					</div>
				</div>
			) : null}
		</article>
	);
};

export const UserMobileCard = memo(UserMobileCardInner);
