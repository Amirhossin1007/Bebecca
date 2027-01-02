import type { DataTableRowAction, RowActionItem } from "components/ui";
import { getApiErrorMessage } from "components/users/apiError";
import { useDashboard } from "contexts/DashboardContext";
import {
	Ban,
	BarChart3,
	Check,
	CopyPlus,
	Eye,
	FileCode2,
	Globe,
	Link2,
	Pencil,
	QrCode,
	RefreshCw,
	Trash2,
	Unlink,
} from "lucide-react";
import { useCallback, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { fetch } from "service/http";
import type { UserApi, UserListItem } from "types/User";
import {
	canDeleteUserByTrafficCap,
	isUserManagementLocked,
} from "utils/adminTraffic";
import { copyTextToClipboard } from "utils/clipboard";
import { generateUserLinks } from "utils/userLinks";
import { FormatMenuItems } from "./UserRowActionButtons";
import {
	deduplicateUserIPRecords,
	formatUserIPRecords,
	type UserIPDialogState,
	type UserIPsResponse,
} from "./userIPsUtils";

type NotifyFn = (
	title: string,
	status: "success" | "error",
	options?: { description?: string; duration?: number },
) => void;

type UseUserRowActionsOptions = {
	userData: UserApi;
	canOpenUserDialog: boolean;
	canViewTraffic: boolean;
	canToggleUserStatus: boolean;
	canResetUsageActions: boolean;
	canRevokeSubActions: boolean;
	canDeleteUserActions: boolean;
	notify: NotifyFn;
	onRequestDelete: (user: UserListItem) => void;
	onViewDetails: (user: UserListItem) => void;
};

const formatUserLink = (link?: string | null) => {
	if (!link) return "";
	return link.startsWith("/") ? window.location.origin + link : link;
};

export type PendingUserRowConfirmAction =
	| { type: "disable"; user: UserListItem }
	| { type: "enable"; user: UserListItem };

export const useUserRowActions = ({
	userData,
	canOpenUserDialog,
	canViewTraffic,
	canToggleUserStatus,
	canResetUsageActions,
	canRevokeSubActions,
	canDeleteUserActions,
	notify,
	onRequestDelete,
	onViewDetails,
}: UseUserRowActionsOptions) => {
	const { t } = useTranslation();
	const onEditingUser = useDashboard((state) => state.onEditingUser);
	const onCloneUser = useDashboard((state) => state.onCloneUser);
	const deleteUser = useDashboard((state) => state.deleteUser);
	const refetchUsers = useDashboard((state) => state.refetchUsers);
	const setQRCode = useDashboard((state) => state.setQRCode);
	const setSubLink = useDashboard((state) => state.setSubLink);
	const linkTemplates = useDashboard((state) => state.linkTemplates);

	const [contextAction, setContextAction] = useState<string | null>(null);
	const contextActionRef = useRef<string | null>(null);
	const setActiveAction = useCallback((next: string | null) => {
		contextActionRef.current = next;
		setContextAction(next);
	}, []);
	const [ipDialog, setIPDialog] = useState<UserIPDialogState | null>(null);
	const [usageDialogUser, setUsageDialogUser] = useState<UserListItem | null>(
		null,
	);
	const [pendingConfirmAction, setPendingConfirmAction] =
		useState<PendingUserRowConfirmAction | null>(null);
	const [confirmActionBusy, setConfirmActionBusy] = useState(false);

	const copyUserText = useCallback(
		async (text: string, successLabel: string) => {
			if (!text) return false;
			try {
				await copyTextToClipboard(text);
				notify(successLabel, "success", { duration: 1800 });
				return true;
			} catch {
				notify(t("usersTable.copyFailed"), "error", { duration: 1800 });
				return false;
			}
		},
		[notify, t],
	);

	const handleResetUsage = useCallback((user: UserListItem) => {
		useDashboard.setState({ resetUsageUser: user });
	}, []);

	const handleRevokeSub = useCallback((user: UserListItem) => {
		useDashboard.setState({ revokeSubscriptionUser: user });
	}, []);

	const updateUserStatus = useCallback(
		async (user: UserListItem, nextStatus: "disabled" | "active") => {
			const actionKey = nextStatus === "disabled" ? "disable" : "enable";
			if (contextActionRef.current === actionKey) return;
			setActiveAction(actionKey);
			try {
				await fetch(`/v2/users/${encodeURIComponent(user.username)}`, {
					method: "PUT",
					body: { status: nextStatus },
				});
				notify(
					t(
						nextStatus === "disabled"
							? "usersTable.disableUserSuccess"
							: "usersTable.enableUserSuccess",
						{ username: user.username },
					),
					"success",
				);
				refetchUsers(true);
			} catch (error) {
				notify(getApiErrorMessage(error, t("error")), "error");
			} finally {
				setActiveAction(null);
			}
		},
		[notify, refetchUsers, setActiveAction, t],
	);

	const requestDisableUser = useCallback(
		(user: UserListItem) => {
			if (!canToggleUserStatus || user.status === "disabled") return;
			setPendingConfirmAction({ type: "disable", user });
		},
		[canToggleUserStatus],
	);

	const requestEnableUser = useCallback(
		(user: UserListItem) => {
			if (!canToggleUserStatus || user.status !== "disabled") return;
			setPendingConfirmAction({ type: "enable", user });
		},
		[canToggleUserStatus],
	);

	const executePendingConfirmAction = useCallback(async () => {
		if (!pendingConfirmAction || confirmActionBusy) return;
		setConfirmActionBusy(true);
		try {
			await updateUserStatus(
				pendingConfirmAction.user,
				pendingConfirmAction.type === "disable" ? "disabled" : "active",
			);
			setPendingConfirmAction(null);
		} finally {
			setConfirmActionBusy(false);
		}
	}, [confirmActionBusy, pendingConfirmAction, updateUserStatus]);

	const handleGetIPsByUsername = useCallback(
		async (username: string) => {
			if (contextActionRef.current === "ips") return;
			setActiveAction("ips");
			setIPDialog({ username, records: [] });
			try {
				const response = await fetch<UserIPsResponse>(
					`/user/${encodeURIComponent(username)}/ips`,
				);
				setIPDialog((current) =>
					current?.username === username
						? {
								username,
								records: deduplicateUserIPRecords(response.ips || []),
							}
						: current,
				);
			} catch (error) {
				const message = getApiErrorMessage(error, t("usersTable.getIpsFailed"));
				setIPDialog((current) =>
					current?.username === username
						? { ...current, error: message }
						: current,
				);
			} finally {
				setActiveAction(null);
			}
		},
		[setActiveAction, t],
	);

	const handleGetIPs = useCallback(
		(user: UserListItem) => handleGetIPsByUsername(user.username),
		[handleGetIPsByUsername],
	);

	const handleCopyIPs = useCallback(async () => {
		if (!ipDialog?.records.length) return;
		try {
			await copyTextToClipboard(
				formatUserIPRecords(ipDialog.records, t("usersTable.noOnlineIps")),
			);
			notify(t("usersTable.ipsCopied"), "success", { duration: 1800 });
		} catch {
			notify(t("usersTable.copyFailed"), "error", { duration: 1800 });
		}
	}, [ipDialog, notify, t]);

	const handleDeleteUser = useCallback(
		async (user: UserListItem) => {
			setActiveAction("delete");
			try {
				await deleteUser(user);
				notify(
					t("deleteUser.deleteSuccess", { username: user.username }),
					"success",
					{ duration: 3000 },
				);
				refetchUsers(true);
			} catch (error) {
				notify(getApiErrorMessage(error, t("error")), "error");
			} finally {
				setActiveAction(null);
			}
		},
		[deleteUser, notify, refetchUsers, setActiveAction, t],
	);

	const getUserRowActions = useCallback(
		(user: UserListItem): DataTableRowAction<UserListItem>[] => {
			const rowManagementLocked = isUserManagementLocked(
				userData,
				user.service_id,
			);
			const subscriptionLink = formatUserLink(user.subscription_url);

			const actions: DataTableRowAction<UserListItem>[] = [
				{
					id: "copy-subscription",
					section: "access",
					label: t("usersTable.copyLink"),
					icon: <Link2 className="size-4" />,
					disabled: !subscriptionLink,
					onClick: () =>
						void copyUserText(
							subscriptionLink,
							t("usersTable.subscriptionCopied"),
						),
				},
				{
					id: "qr",
					section: "access",
					label: t("usersTable.qrCode"),
					icon: <QrCode className="size-4" />,
					onClick: () => {
						const links = generateUserLinks(user, linkTemplates);
						setQRCode(links, user.username);
						setSubLink(subscriptionLink);
					},
				},
				{
					id: "view-details",
					section: "inspect",
					label: t("usersTable.viewDetails"),
					icon: <Eye className="size-4" />,
					onClick: () => onViewDetails(user),
				},
			];

			if (canViewTraffic) {
				actions.push({
					id: "usage-history",
					section: "inspect",
					label: t("usersTable.usageHistory"),
					icon: <BarChart3 className="size-4" />,
					onClick: () => setUsageDialogUser(user),
				});
			}

			actions.push({
				id: "get-ips",
				section: "inspect",
				label: t("usersTable.getIps"),
				icon: <Globe className="size-4" />,
				onClick: () => void handleGetIPs(user),
			});

			if (canOpenUserDialog && !rowManagementLocked) {
				actions.push({
					id: "edit",
					section: "manage",
					label: t("userDialog.editUser"),
					icon: <Pencil className="size-4" />,
					onClick: () => onEditingUser(user),
				});
				actions.push({
					id: "clone",
					section: "manage",
					label: t("usersTable.cloneUser"),
					icon: <CopyPlus className="size-4" />,
					onClick: () => onCloneUser(user),
				});
			}

			if (
				canToggleUserStatus &&
				!rowManagementLocked &&
				user.status !== "disabled"
			) {
				actions.push({
					id: "disable",
					section: "lifecycle",
					label: t("usersTable.disableUser"),
					icon: <Ban className="size-4" />,
					onClick: () => requestDisableUser(user),
				});
			}

			if (
				canToggleUserStatus &&
				!rowManagementLocked &&
				user.status === "disabled"
			) {
				actions.push({
					id: "enable",
					section: "lifecycle",
					label: t("usersTable.enableUser"),
					icon: <Check className="size-4" />,
					onClick: () => requestEnableUser(user),
				});
			}

			if (canResetUsageActions && !rowManagementLocked) {
				actions.push({
					id: "reset",
					section: "lifecycle",
					label: t("usersTable.resetUsage"),
					icon: <RefreshCw className="size-4" />,
					onClick: () => handleResetUsage(user),
				});
			}

			if (canRevokeSubActions && !rowManagementLocked) {
				actions.push({
					id: "revoke",
					section: "lifecycle",
					label: t("usersTable.revokeSub"),
					icon: <Unlink className="size-4" />,
					onClick: () => handleRevokeSub(user),
				});
			}

			if (canDeleteUserActions && canDeleteUserByTrafficCap(userData, user)) {
				actions.push({
					id: "delete",
					section: "danger",
					label: t("deleteUser.title"),
					icon: <Trash2 className="size-4" />,
					isDanger: true,
					onClick: () => onRequestDelete(user),
				});
			}

			return actions;
		},
		[
			canDeleteUserActions,
			canOpenUserDialog,
			canResetUsageActions,
			canRevokeSubActions,
			canToggleUserStatus,
			canViewTraffic,
			copyUserText,
			handleGetIPs,
			handleResetUsage,
			handleRevokeSub,
			linkTemplates,
			onCloneUser,
			onEditingUser,
			onRequestDelete,
			onViewDetails,
			requestDisableUser,
			requestEnableUser,
			setQRCode,
			setSubLink,
			t,
			userData,
		],
	);

	const buildUserMenuItems = useCallback(
		(user: UserListItem): RowActionItem[] => {
			const base: RowActionItem[] = getUserRowActions(user).map((action) => ({
				id: action.id,
				label: action.label,
				icon: action.icon,
				color: action.color,
				isDanger: action.isDanger,
				section: action.section,
				disabled:
					typeof action.disabled === "function"
						? action.disabled(user)
						: action.disabled,
				onClick: action.onClick ? () => action.onClick?.(user) : undefined,
			}));
			const qrIdx = base.findIndex((item) => item.id === "qr");
			const formatsSub: RowActionItem = {
				id: "formats-submenu",
				section: "access",
				label: t("qrHub.formatsMenu"),
				icon: <FileCode2 className="size-4" />,
				renderSubContent: (closeMenu) => (
					<FormatMenuItems user={user} onDone={closeMenu} />
				),
			};
			if (qrIdx >= 0) {
				base.splice(qrIdx, 0, formatsSub);
			} else {
				base.unshift(formatsSub);
			}
			return base;
		},
		[getUserRowActions, t],
	);

	return {
		contextAction,
		ipDialog,
		setIPDialog,
		usageDialogUser,
		setUsageDialogUser,
		pendingConfirmAction,
		setPendingConfirmAction,
		confirmActionBusy,
		executePendingConfirmAction,
		handleCopyIPs,
		handleRetryIPs: handleGetIPsByUsername,
		handleDeleteUser,
		getUserRowActions,
		buildUserMenuItems,
	};
};
