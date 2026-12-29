import { getApiErrorMessage } from "components/users/apiError";
import { useDashboard } from "contexts/DashboardContext";
import { useState } from "react";
import { useTranslation } from "react-i18next";
import { fetch } from "service/http";
import type { UserApi, UserListItem } from "types/User";
import {
	canDeleteUserByTrafficCap,
	isUserManagementLocked,
} from "utils/adminTraffic";
import { formatLocalizedNumber } from "utils/userFormatting";

type NotifyFn = (
	title: string,
	status: "success" | "error",
	options?: { description?: string; duration?: number },
) => void;

type UseUsersBulkActionsOptions = {
	selectedUsers: UserListItem[];
	userData: UserApi;
	notify: NotifyFn;
	onClearSelection: () => void;
};

export const useUsersBulkActions = ({
	selectedUsers,
	userData,
	notify,
	onClearSelection,
}: UseUsersBulkActionsOptions) => {
	const { t, i18n } = useTranslation();
	const lang = i18n.resolvedLanguage || i18n.language || "en";
	const deleteUser = useDashboard((state) => state.deleteUser);
	const resetDataUsage = useDashboard((state) => state.resetDataUsage);
	const revokeSubscription = useDashboard((state) => state.revokeSubscription);
	const refetchUsers = useDashboard((state) => state.refetchUsers);

	const [bulkAction, setBulkAction] = useState<string | null>(null);
	const [isBulkResetOpen, setIsBulkResetOpen] = useState(false);
	const [pendingBulkConfirm, setPendingBulkConfirm] = useState<
		"disable" | "enable" | "revoke" | null
	>(null);

	const selectedUsersManagementLocked = selectedUsers.some((user) =>
		isUserManagementLocked(userData, user.service_id),
	);
	const bulkDisableTargets = selectedUsers.filter(
		(user) => user.status !== "disabled",
	);
	const bulkEnableTargets = selectedUsers.filter(
		(user) => user.status === "disabled",
	);
	const bulkDeleteTargets = selectedUsers.filter((user) =>
		canDeleteUserByTrafficCap(userData, user),
	);

	const runBulkUserAction = async (
		action: string,
		users: UserListItem[],
		handler: (user: UserListItem) => Promise<unknown>,
		successLabel: string,
	) => {
		if (!users.length || bulkAction) return;
		setBulkAction(action);
		try {
			await Promise.all(users.map((user) => handler(user)));
			notify(successLabel, "success", {
				description: t("usersTable.bulkActionCount", {
					count: formatLocalizedNumber(users.length, lang, {
						useGrouping: false,
					}),
				}),
			});
			onClearSelection();
			refetchUsers(true);
		} catch (error) {
			notify(getApiErrorMessage(error, t("error")), "error");
		} finally {
			setBulkAction(null);
		}
	};

	const handleBulkDisable = () =>
		runBulkUserAction(
			"disable",
			bulkDisableTargets,
			(user) =>
				fetch(`/v2/users/${encodeURIComponent(user.username)}`, {
					method: "PUT",
					body: { status: "disabled" },
				}),
			t("usersTable.disableUser"),
		);

	const handleBulkEnable = () =>
		runBulkUserAction(
			"enable",
			bulkEnableTargets,
			(user) =>
				fetch(`/v2/users/${encodeURIComponent(user.username)}`, {
					method: "PUT",
					body: { status: "active" },
				}),
			t("usersTable.enableUser"),
		);

	const handleBulkReset = async () => {
		await runBulkUserAction(
			"reset",
			selectedUsers,
			(user) => resetDataUsage(user),
			t("usersTable.resetUsage"),
		);
		setIsBulkResetOpen(false);
	};

	const handleBulkRevoke = () =>
		runBulkUserAction(
			"revoke",
			selectedUsers,
			(user) => revokeSubscription(user),
			t("usersTable.revokeSub"),
		);

	const executePendingBulkConfirm = async () => {
		if (!pendingBulkConfirm) return;
		if (pendingBulkConfirm === "disable") {
			await handleBulkDisable();
		} else if (pendingBulkConfirm === "enable") {
			await handleBulkEnable();
		} else if (pendingBulkConfirm === "revoke") {
			await handleBulkRevoke();
		}
		setPendingBulkConfirm(null);
	};

	const handleBulkDelete = () =>
		runBulkUserAction(
			"delete",
			bulkDeleteTargets,
			(user) => deleteUser(user),
			t("deleteUser.title"),
		);

	return {
		bulkAction,
		isBulkResetOpen,
		setIsBulkResetOpen,
		pendingBulkConfirm,
		setPendingBulkConfirm,
		executePendingBulkConfirm,
		selectedUsersManagementLocked,
		bulkDisableTargets,
		bulkEnableTargets,
		bulkDeleteTargets,
		handleBulkDisable,
		handleBulkEnable,
		handleBulkReset,
		handleBulkRevoke,
		handleBulkDelete,
	};
};
