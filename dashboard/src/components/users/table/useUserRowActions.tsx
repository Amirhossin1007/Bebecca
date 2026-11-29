import type { DataTableRowAction } from "components/ui";
import { getApiErrorMessage } from "components/users/apiError";
import { useDashboard } from "contexts/DashboardContext";
import {
	Ban,
	CalendarDays,
	ChartColumn,
	Check,
	CirclePlus,
	Clock,
	Copy,
	Database,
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
import { generateUserLinks } from "utils/userLinks";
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
	canMutateUsers: boolean;
	canDeleteUserActions: boolean;
	notify: NotifyFn;
	onRequestDelete: (user: UserListItem) => void;
};

const formatUserLink = (link?: string | null) => {
	if (!link) return "";
	return link.startsWith("/") ? window.location.origin + link : link;
};

export type PendingUserRowConfirmAction =
	| { type: "disable"; user: UserListItem }
	| { type: "enable"; user: UserListItem }
	| { type: "extend-expire"; user: UserListItem };

export const useUserRowActions = ({
	userData,
	canOpenUserDialog,
	canViewTraffic,
	canToggleUserStatus,
	canResetUsageActions,
	canRevokeSubActions,
	canMutateUsers,
	canDeleteUserActions,
	notify,
	onRequestDelete,
}: UseUserRowActionsOptions) => {
	const { t } = useTranslation();
	const onEditingUser = useDashboard((state) => state.onEditingUser);
	const deleteUser = useDashboard((state) => state.deleteUser);
	const refetchUsers = useDashboard((state) => state.refetchUsers);
	const setQRCode = useDashboard((state) => state.setQRCode);
	const setSubLink = useDashboard((state) => state.setSubLink);
	const linkTemplates = useDashboard((state) => state.linkTemplates);

	const [contextAction, setContextAction] = useState<string | null>(null);
	const [trafficUser, setTrafficUser] = useState<UserListItem | null>(null);
	const [ipDialog, setIPDialog] = useState<UserIPDialogState | null>(null);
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

	const handleAddTraffic = useCallback(
		async (user: UserListItem, deltaBytes: number) => {
			const currentLimit = user.data_limit ?? 0;
			if (currentLimit <= 0) return;
			try {
				await fetch(`/v2/users/${encodeURIComponent(user.username)}`, {
					method: "PUT",
					body: { data_limit: currentLimit + deltaBytes },
				});
				notify(t("usersTable.addTrafficSuccess"), "success");
				refetchUsers(true);
			} catch (error) {
				notify(getApiErrorMessage(error, t("error")), "error");
				throw error;
			}
		},
		[notify, refetchUsers, t],
	);

	const handleExtendExpire = useCallback(
		async (user: UserListItem, days: number) => {
			if (
				user.expire === null ||
				user.expire === 0 ||
				user.expire === undefined
			) {
				return;
			}
			setContextAction("expire");
			try {
				const nextExpire = Math.floor(user.expire + days * 86400);
				await fetch(`/v2/users/${encodeURIComponent(user.username)}`, {
					method: "PUT",
					body: { expire: nextExpire },
				});
				notify(t("usersTable.extendExpireSuccess"), "success");
				refetchUsers(true);
			} catch (error) {
				notify(getApiErrorMessage(error, t("error")), "error");
			} finally {
				setContextAction(null);
			}
		},
		[notify, refetchUsers, t],
	);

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

	const requestExtendExpire = useCallback((user: UserListItem) => {
		if (
			user.expire === null ||
			user.expire === 0 ||
			user.expire === undefined
		) {
			return;
		}
		setPendingConfirmAction({ type: "extend-expire", user });
	}, []);

	const executePendingConfirmAction = useCallback(async () => {
		if (!pendingConfirmAction || confirmActionBusy) return;
		setConfirmActionBusy(true);
		try {
			if (pendingConfirmAction.type === "disable") {
				await updateUserStatus(pendingConfirmAction.user, "disabled");
			} else if (pendingConfirmAction.type === "enable") {
				await updateUserStatus(pendingConfirmAction.user, "active");
			} else if (pendingConfirmAction.type === "extend-expire") {
				await handleExtendExpire(pendingConfirmAction.user, 30);
			}
			setPendingConfirmAction(null);
		} finally {
			setConfirmActionBusy(false);
		}
	}, [
		confirmActionBusy,
		handleExtendExpire,
		pendingConfirmAction,
		updateUserStatus,
	]);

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
			const canMutateRow = canMutateUsers && !rowManagementLocked;
			const subscriptionLink = formatUserLink(user.subscription_url);
			const configLinks = generateUserLinks(user, linkTemplates);
			const configLinksText = configLinks.join("\n");

			const actions: DataTableRowAction<UserListItem>[] = [];

			if (canOpenUserDialog && !rowManagementLocked) {
				actions.push({
					id: "edit",
					section: "manage",
					label: t("userDialog.editUser"),
					icon: <Pencil className="size-4" />,
					onClick: () => onEditingUser(user),
				});
			}

			if (canMutateRow && user.data_limit !== null && user.data_limit !== 0) {
				actions.push({
					id: "add-traffic",
					section: "manage",
					label: t("services.userActions.traffic.add"),
					icon: <CirclePlus className="size-4" />,
					onClick: () => setTrafficUser(user),
				});
			}

			if (canMutateRow) {
				actions.push({
					id: "set-data-limit",
					section: "manage",
					label: t("usersTable.setDataLimit"),
					icon: <Database className="size-4" />,
					onClick: () =>
						useDashboard.setState({
							quickEditUser: { user, field: "data_limit" },
						}),
				});
			}

			if (
				canMutateRow &&
				user.expire !== null &&
				user.expire !== 0 &&
				user.expire !== undefined
			) {
				actions.push({
					id: "extend-expire",
					section: "manage",
					label: t("usersTable.add30Days"),
					icon: <Clock className="size-4" />,
					disabled: contextAction === "expire",
					onClick: () => requestExtendExpire(user),
				});
			}

			if (canMutateRow) {
				actions.push({
					id: "set-expiry",
					section: "manage",
					label: t("usersTable.setExpiry"),
					icon: <CalendarDays className="size-4" />,
					onClick: () =>
						useDashboard.setState({
							quickEditUser: { user, field: "expire" },
						}),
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
					disabled: configLinks.length === 0,
					onClick: () =>
						void copyUserText(configLinksText, t("usersTable.configsCopied")),
				},
				{
					id: "qr",
					section: "access",
					label: t("usersTable.qrCode"),
					icon: <QrCode className="size-4" />,
					onClick: () => {
						setQRCode(configLinks, user.username);
						setSubLink(subscriptionLink);
					},
				},
			);

			if (canViewTraffic) {
				actions.push({
					id: "usage-history",
					section: "inspect",
					label: t("usersTable.usageHistory"),
					icon: <ChartColumn className="size-4" />,
					onClick: () => onEditingUser(user, 1),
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
			canMutateUsers,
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
			onEditingUser,
			onRequestDelete,
			requestDisableUser,
			requestEnableUser,
			requestExtendExpire,
			setQRCode,
			setSubLink,
			t,
			userData,
		],
	);

	return {
		contextAction,
		trafficUser,
		setTrafficUser,
		ipDialog,
		setIPDialog,
		pendingConfirmAction,
		setPendingConfirmAction,
		confirmActionBusy,
		executePendingConfirmAction,
		handleAddTraffic,
		handleCopyIPs,
		handleDeleteUser,
		getUserRowActions,
	};
};
