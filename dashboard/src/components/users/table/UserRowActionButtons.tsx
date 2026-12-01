import { DeleteConfirmDialog } from "components/dialogs/ConfirmDialog";
import {
	type DataTableRowAction,
	type RowActionItem,
	RowActionsMenu,
} from "components/ui";
import { RowActionButton } from "components/ui/row-actions";
import { toast } from "components/ui/sonner";
import { useDashboard } from "contexts/DashboardContext";
import { cn } from "lib/cn";
import { Check, Copy, Link2, Pencil, QrCode, Trash2 } from "lucide-react";
import { type FC, memo, useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import type { User, UserListItem } from "types/User";
import { copyTextToClipboard } from "utils/clipboard";
import { generateUserLinks, hasUserLinks } from "utils/userLinks";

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
	onDelete?: () => void | Promise<void>;
	onDeleteUser?: (user: UserListItem) => void | Promise<void>;
	onRequestDeleteUser?: (user: UserListItem) => void;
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
	onDelete,
	onDeleteUser,
	onRequestDeleteUser,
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
	const hasConfigLinks = !menuOnly && hasUserLinks(user, linkTemplates);
	const canDeleteAction = Boolean(onRequestDeleteUser || onDelete || onDeleteUser);

	const [copied, setCopied] = useState(false);
	const [copiedConfigs, setCopiedConfigs] = useState(false);

	useEffect(() => {
		if (!copied) return undefined;
		const timer = window.setTimeout(() => setCopied(false), 1200);
		return () => window.clearTimeout(timer);
	}, [copied]);

	useEffect(() => {
		if (!copiedConfigs) return undefined;
		const timer = window.setTimeout(() => setCopiedConfigs(false), 1200);
		return () => window.clearTimeout(timer);
	}, [copiedConfigs]);

	return (
		<fieldset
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
									className="text-emerald-700 dark:text-emerald-400"
								/>
							) : (
								<Link2 aria-hidden="true" />
							)
						}
						disabled={!subscriptionLink}
						className={
							copied
								? "bg-emerald-500/12 text-emerald-700 dark:text-emerald-400 min-[769px]:hover:bg-emerald-500/16 min-[769px]:hover:text-emerald-700 dark:min-[769px]:hover:text-emerald-300"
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
						label={copiedConfigs ? t("copied") : t("usersTable.copyConfigs")}
						icon={
							copiedConfigs ? (
								<Check
									aria-hidden="true"
									className="text-emerald-700 dark:text-emerald-400"
								/>
							) : (
								<Copy aria-hidden="true" />
							)
						}
						disabled={!hasConfigLinks}
						className={
							copiedConfigs
								? "bg-emerald-500/12 text-emerald-700 dark:text-emerald-400 min-[769px]:hover:bg-emerald-500/16 min-[769px]:hover:text-emerald-700 dark:min-[769px]:hover:text-emerald-300"
								: undefined
						}
						onClick={() => {
							const links = generateUserLinks(user, linkTemplates);
							void copyTextToClipboard(links.join("\n"))
								.then(() => {
									setCopiedConfigs(true);
									toast.success(t("usersTable.configsCopied"), {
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
					{canDeleteAction &&
						(onRequestDeleteUser ? (
							<RowActionButton
								nativeTooltip
								label={t("deleteUser.title")}
								icon={<Trash2 aria-hidden="true" />}
								danger
								onClick={() => onRequestDeleteUser(user as UserListItem)}
							/>
						) : (
							<DeleteConfirmDialog
								description={t("deleteUser.prompt", { username: user.username })}
								onConfirm={() =>
									onDelete
										? onDelete()
										: (onDeleteUser?.(user as UserListItem) ?? Promise.resolve())
								}
							>
								<RowActionButton
									nativeTooltip
									label={t("deleteUser.title")}
									icon={<Trash2 aria-hidden="true" />}
									danger
								/>
							</DeleteConfirmDialog>
						))}
				</>
			)}
			{(buildMenuActions
				? hasMenuActions !== false
				: Boolean(menuActions && menuActions.length > 0)) && (
				<RowActionsMenu
					nativeTooltip
					actions={
						buildMenuActions
							? () => buildMenuActions(user as UserListItem)
							: (menuActions ?? EMPTY_MENU_ACTIONS)
					}
					hasActions={hasMenuActions}
					label={t("actions")}
				/>
			)}
		</fieldset>
	);
};

export const UserRowActionButtons = memo(UserRowActionButtonsInner);
