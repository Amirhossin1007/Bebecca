import {
	type DataTableRowAction,
	type RowActionItem,
	RowActionsMenu,
} from "components/ui";
import { RowActionButton } from "components/ui/row-actions";
import { toast } from "components/ui/sonner";
import { useDashboard } from "contexts/DashboardContext";
import { cn } from "lib/cn";
import { Check, Eye, Link2, Pencil, QrCode } from "lucide-react";
import { type FC, memo, useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import type { User, UserListItem } from "types/User";
import { copyTextToClipboard } from "utils/clipboard";
import { generateUserLinks } from "utils/userLinks";

export const USER_MENU_SECTION_PRIORITY: Record<string, number> = {
	access: 10,
	inspect: 20,
	manage: 30,
	lifecycle: 40,
	danger: 90,
};

export const toMenuItems = (
	actions: DataTableRowAction<UserListItem>[],
	row: UserListItem,
): RowActionItem[] =>
	actions.map((action) => ({
		id: action.id,
		label: action.label,
		icon: action.icon,
		color: action.color,
		isDanger: action.isDanger,
		section: action.section,
		disabled:
			typeof action.disabled === "function"
				? action.disabled(row)
				: action.disabled,
		onClick: action.onClick ? () => action.onClick?.(row) : undefined,
	}));

type ActionButtonsUser = User | UserListItem;

const EMPTY_MENU_ACTIONS: RowActionItem[] = [];

type UserRowActionButtonsProps = {
	user: ActionButtonsUser;
	onViewDetails?: (user: UserListItem) => void;
	onEdit?: () => void;
	onEditUser?: (user: UserListItem) => void;
	isRTL?: boolean;
	menuActions?: RowActionItem[];
	buildMenuActions?: (user: UserListItem) => RowActionItem[];
	hasMenuActions?: boolean;
	menuOnly?: boolean;
};

const formatLink = (link?: string | null) => {
	if (!link) return "";
	return link.startsWith("/") ? window.location.origin + link : link;
};

const UserRowActionButtonsInner: FC<UserRowActionButtonsProps> = ({
	user,
	onViewDetails,
	onEdit,
	onEditUser,
	isRTL,
	menuActions,
	buildMenuActions,
	hasMenuActions,
	menuOnly = false,
}) => {
	const { t } = useTranslation();
	const setQRCode = useDashboard((state) => state.setQRCode);
	const setSubLink = useDashboard((state) => state.setSubLink);
	const linkTemplates = useDashboard((state) => state.linkTemplates);

	const subscriptionLink = formatLink(user.subscription_url);

	const [copied, setCopied] = useState(false);

	useEffect(() => {
		if (!copied) return undefined;
		const timer = window.setTimeout(() => setCopied(false), 1200);
		return () => window.clearTimeout(timer);
	}, [copied]);

	return (
		<div
			role="toolbar"
			aria-label={t("actions")}
			dir={isRTL ? "rtl" : "ltr"}
			onClick={(event) => {
				event.preventDefault();
				event.stopPropagation();
			}}
			onKeyDown={(event) => {
				event.stopPropagation();
			}}
			className={cn(
				"m-0 flex flex-row flex-nowrap items-center justify-end gap-0.5 border-0 p-0",
			)}
		>
			{!menuOnly && (
				<>
					<RowActionButton
						nativeTooltip
						label={copied ? t("copied") : t("usersTable.copyLink")}
						icon={
							copied ? (
								<Check
									aria-hidden="true"
									className="text-green-700 dark:text-panel-success"
								/>
							) : (
								<Link2 aria-hidden="true" />
							)
						}
						disabled={!subscriptionLink}
						className={
							copied
								? "text-green-700 bg-green-600/12 dark:text-panel-success dark:bg-panel-success/12 min-[769px]:hover:bg-green-600/18 min-[769px]:hover:text-green-700 dark:min-[769px]:hover:bg-panel-success/18 dark:min-[769px]:hover:text-panel-success"
								: undefined
						}
						onClick={() => {
							void copyTextToClipboard(subscriptionLink)
								.then(() => {
									setCopied(true);
									toast.success(t("usersTable.subscriptionCopied"), {
										duration: 1800,
									});
								})
								.catch(() =>
									toast.error(t("usersTable.copyFailed"), { duration: 1800 }),
								);
						}}
					/>
					<RowActionButton
						nativeTooltip
						label={t("usersTable.qrCode")}
						icon={<QrCode aria-hidden="true" />}
						onClick={() => {
							const links = generateUserLinks(user, linkTemplates);
							setQRCode(links, user.username);
							setSubLink(subscriptionLink);
						}}
					/>
					{onViewDetails && (
						<RowActionButton
							nativeTooltip
							label={t("usersTable.viewDetails")}
							icon={<Eye aria-hidden="true" />}
							onClick={() => onViewDetails(user as UserListItem)}
						/>
					)}
					{(onEdit || onEditUser) && (
						<RowActionButton
							nativeTooltip
							label={t("userDialog.editUser")}
							icon={<Pencil aria-hidden="true" />}
							onClick={() => {
								if (onEdit) {
									onEdit();
								} else {
									onEditUser?.(user as UserListItem);
								}
							}}
						/>
					)}
				</>
			)}
			{(buildMenuActions
				? hasMenuActions !== false
				: Boolean(menuActions && menuActions.length > 0)) && (
				<RowActionsMenu
					nativeTooltip
					sectionPriority={USER_MENU_SECTION_PRIORITY}
					actions={
						buildMenuActions
							? () => buildMenuActions(user as UserListItem)
							: (menuActions ?? EMPTY_MENU_ACTIONS)
					}
					hasActions={hasMenuActions}
					label={t("actions")}
				/>
			)}
		</div>
	);
};

export const UserRowActionButtons = memo(UserRowActionButtonsInner);
