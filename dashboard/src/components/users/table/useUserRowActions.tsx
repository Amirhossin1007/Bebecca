import type { DataTableRowAction } from "components/ui";
import { getApiErrorMessage } from "components/users/apiError";
import { useDashboard } from "contexts/DashboardContext";
import {
	Ban,
	BarChart3,
	Check,
	Copy,
	CopyPlus,
	Eye,
	Globe,
	Link2,
	Pencil,
	QrCode,
	RefreshCw,
	Trash2,
	Unlink,
} from "lucide-react";
import { useCallback, useState } from "react";
import { useTranslation } from "react-i18next";
import { fetch } from "service/http";
import type { UserApi, UserListItem } from "types/User";
import {
	canDeleteUserByTrafficCap,
	isUserManagementLocked,
} from "utils/adminTraffic";
import { copyTextToClipboard } from "utils/clipboard";
import { generateUserLinks, hasUserLinks } from "utils/userLinks";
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
			setContextAction(actionKey);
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
				setContextAction(null);
			}
		},
		[notify, refetchUsers, t],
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

	const handleGetIPs = useCallback(
		async (user: UserListItem) => {
			setContextAction("ips");
			setIPDialog({ username: user.username, records: [] });
			try {
				const response = await fetch<UserIPsResponse>(
					`/user/${encodeURIComponent(user.username)}/ips`,
				);
				setIPDialog((current) =>
					current?.username === user.username
						? {
								username: user.username,
								records: deduplicateUserIPRecords(response.ips || []),
							}
						: current,
				);
			} catch (error) {
				const message = getApiErrorMessage(error, t("usersTable.getIpsFailed"));
				setIPDialog((current) =>
					current?.username === user.username
						? { ...current, error: message }
						: current,
				);
			} finally {
				setContextAction(null);
			}
		},
		[t],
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
			setContextAction("delete");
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
				setContextAction(null);
			}
		},
		[deleteUser, notify, refetchUsers, t],
	);

	const getUserRowActions = useCallback(
		(user: UserListItem): DataTableRowAction<UserListItem>[] => {
			const rowManagementLocked = isUserManagementLocked(
				userData,
				user.service_id,
			);
			const subscriptionLink = formatUserLink(user.subscription_url);
			const configAvailable = hasUserLinks(user, linkTemplates);

			const actions: DataTableRowAction<UserListItem>[] = [];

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

			actions.push(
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
					id: "copy-configs",
					section: "access",
					label: t("usersTable.copyConfigs"),
					icon: <Copy className="size-4" />,
					disabled: !configAvailable,
					onClick: () => {
						const links = generateUserLinks(user, linkTemplates);
						void copyUserText(links.join("\n"), t("usersTable.configsCopied"));
					},
				},
				{
					id: "copy-id",
					section: "access",
					label: t("usersTable.copyId"),
					icon: <Copy className="size-4" />,
					onClick: () =>
						void copyUserText(String(user.id), t("usersTable.idCopied")),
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
			);

			actions.push({
				id: "view-details",
				section: "inspect",
				label: t("usersTable.viewDetails"),
				icon: <Eye className="size-4" />,
				onClick: () => onViewDetails(user),
			});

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
				disabled: contextAction === "ips",
				onClick: () => void handleGetIPs(user),
			});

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
					disabled: contextAction === "disable",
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
					disabled: contextAction === "enable",
					onClick: () => requestEnableUser(user),
				});
			}

			if (canResetUsageActions && !rowManagementLocked) {
				actions.push({
					id: "reset",
					section: "lifecycle",
					label: t("usersTable.resetUsage"),
					icon: <RefreshCw className="size-4" />,
					disabled: contextAction === "reset",
					onClick: () => handleResetUsage(user),
				});
			}

			if (canRevokeSubActions && !rowManagementLocked) {
				actions.push({
					id: "revoke",
					section: "lifecycle",
					label: t("usersTable.revokeSub"),
					icon: <Unlink className="size-4" />,
					disabled: contextAction === "revoke",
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
			contextAction,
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
		handleDeleteUser,
		getUserRowActions,
	};
};
