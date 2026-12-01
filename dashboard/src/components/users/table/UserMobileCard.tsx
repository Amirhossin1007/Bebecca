import { AppleEmojiText } from "components/common/AppleEmojiText";
import {
	type DataTableColumn,
	type DataTableRowAction,
	RowActionsMenu,
} from "components/ui";
import { Checkbox } from "components/ui/checkbox";
import { UserUsageBar } from "components/users";
import { cn } from "lib/cn";
import {
	ChevronDown,
	Copy,
	Link2,
	QrCode,
} from "lucide-react";
import { type FC, memo, useMemo, useRef } from "react";
import { useTranslation } from "react-i18next";
import { toast } from "components/ui/sonner";
import type { UserListItem } from "types/User";
import { copyTextToClipboard } from "utils/clipboard";
import { generateUserLinks } from "utils/userLinks";
import { ExpandReveal } from "./ExpandReveal";
import { UserExpandedPanel } from "./UserExpandedPanel";
import { toMenuItems } from "./UserRowActionButtons";
import {
	formatUsernamePreview,
	MobileUserOnlineDot,
	UserStatusLabel,
} from "./UserTableCells";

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

	return (
		<article
			data-slot="user-mobile-card"
			data-selected={selected ? "true" : undefined}
			data-expanded={expanded ? "true" : undefined}
			className={cn(
				"overflow-hidden rounded-[20px] border bg-panel-surface transition-[border-color,background-color] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)]",
				selected
					? "border-panel-accent bg-panel-accent/[0.04]"
					: expanded
						? "border-panel-border-strong"
						: "border-panel-border",
			)}
		>
			<div className="flex items-center gap-1 py-1.5 ps-1.5 pe-1.5">
				<label className="flex size-11 shrink-0 cursor-pointer touch-manipulation items-center justify-center rounded-[12px]">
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
					className="flex min-h-11 min-w-0 flex-1 cursor-pointer touch-manipulation flex-col justify-center gap-1.5 rounded-[12px] px-1.5 py-2 text-start select-none active:scale-[0.99] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-panel-accent"
				>
					<div className="flex w-full min-w-0 items-center justify-between gap-2">
						<div className="flex min-w-0 flex-1 items-center gap-1.5">
							<MobileUserOnlineDot user={user} />
							<span
								dir="ltr"
								className="min-w-0 truncate text-sm font-semibold text-panel-text [unicode-bidi:isolate]"
							>
								{formatUsernamePreview(user.username)}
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

					<div className="flex w-full min-w-0 items-center justify-between gap-2">
						<div className="flex min-w-0 flex-1 items-center gap-1.5">
							<UserStatusLabel status={user.status} className="shrink-0 text-xs" />
							{user.service_name ? (
								<span className="min-w-0 truncate text-xs text-panel-text-muted">
									{" · "}
									<AppleEmojiText>{user.service_name}</AppleEmojiText>
								</span>
							) : null}
						</div>
						{canViewTraffic && (
							<div className="w-[104px] shrink-0">
								<UserUsageBar
									variant="compact"
									used={user.used_traffic}
									total={user.data_limit}
									unlimitedLabel={t("unlimited")}
								/>
							</div>
						)}
					</div>
				</button>

				<div className="shrink-0">
					<RowActionsMenu
						nativeTooltip
						actions={() =>
							toMenuItems(
								getRowActions ? getRowActions(user) : (rowActions ?? []),
								user,
							)
						}
						hasActions={
							getRowActions ? true : Boolean(rowActions && rowActions.length > 0)
						}
						label={t("actions")}
					/>
				</div>
			</div>

			<ExpandReveal open={expanded}>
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
			</ExpandReveal>
		</article>
	);
};

export const UserMobileCard = memo(UserMobileCardInner);
