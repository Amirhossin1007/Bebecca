import { Pagination } from "components/Pagination";
import { UsersTable } from "components/UsersTable";
import { PageHeader, PageLoadingSkeleton } from "components/ui";
import { UsersCreateButton, UsersFilterBar } from "components/users";
import { RefreshSplitButton } from "components/users/RefreshSplitButton";
import { UserActionDialog } from "components/users/UserActionDialog";
import { useOnlineUsersPolling } from "components/users/useOnlineUsersPolling";
import { useDashboard } from "contexts/DashboardContext";
import useGetUser from "hooks/useGetUser";
import { Lock } from "lucide-react";
import { type FC, lazy, Suspense, useEffect } from "react";
import { useTranslation } from "react-i18next";
import { AdminStatus } from "types/Admin";

const UserDialog = lazy(async () => ({
	default: (await import("components/UserDialog")).UserDialog,
}));
const QRCodeDialog = lazy(async () => ({
	default: (await import("components/QRCodeDialog")).QRCodeDialog,
}));
const UserQuickEditModal = lazy(async () => ({
	default: (await import("components/users/UserQuickEditModal"))
		.UserQuickEditModal,
}));

export const UsersPage: FC = () => {
	const { t, i18n } = useTranslation();
	const isRTL = i18n.dir(i18n.language) === "rtl";
	const loading = useDashboard((state) => state.loading);
	const refetchUsers = useDashboard((state) => state.refetchUsers);
	const isUserDialogOpen = useDashboard(
		(state) => state.isCreatingNewUser || Boolean(state.editingUser),
	);
	const isQRCodeDialogOpen = useDashboard(
		(state) => state.QRcodeLinks !== null,
	);
	const isQuickEditOpen = useDashboard((state) => state.quickEditUser !== null);
	const { userData, getUserIsPending } = useGetUser();
	const isAdminDisabled = userData.status === AdminStatus.Disabled;

	const { autoRefreshInterval, setAutoRefreshInterval, refreshOnlineUsers } =
		useOnlineUsersPolling({
			disabled: getUserIsPending || isAdminDisabled,
		});

	useEffect(() => {
		if (getUserIsPending || isAdminDisabled) return;
		const shouldOpenCreate = sessionStorage.getItem("openCreateUser");
		if (shouldOpenCreate === "true") {
			sessionStorage.removeItem("openCreateUser");
			useDashboard.getState().onCreateUser(true);
		}
	}, [getUserIsPending, isAdminDisabled]);

	if (getUserIsPending) {
		return <PageLoadingSkeleton />;
	}

	if (isAdminDisabled) {
		return (
			<div
				dir={isRTL ? "rtl" : "ltr"}
				className="flex flex-col items-stretch gap-5"
			>
				<PageHeader title={t("users")} />
				<div className="flex min-h-[420px] flex-col items-center justify-center rounded-[20px] border border-panel-border bg-panel-surface px-6 py-10 text-center">
					<Lock aria-hidden="true" className="mb-5 size-12 text-destructive" />
					<p className="mb-2 text-xl font-bold text-panel-text">
						{t("usersTable.adminDisabledTitle")}
					</p>
					<p className="max-w-[520px] text-panel-text-secondary">
						{userData.disabled_reason ||
							t("usersTable.adminDisabledDescription")}
					</p>
				</div>
			</div>
		);
	}

	return (
		<div
			dir={isRTL ? "rtl" : "ltr"}
			className="flex flex-col items-stretch gap-4"
		>
			<header className="flex flex-wrap items-center justify-between gap-3 px-0.5">
				<h1 className="min-w-0 text-[19px] font-bold leading-tight tracking-[-0.02em] text-panel-text min-[769px]:text-[22px]">
					{t("users")}
				</h1>
				<div className="flex shrink-0 flex-wrap items-center gap-2 max-sm:w-full max-sm:justify-between">
					<RefreshSplitButton
						onRefresh={() => {
							refetchUsers(true);
							void refreshOnlineUsers();
						}}
						loading={loading}
						interval={autoRefreshInterval}
						onIntervalChange={setAutoRefreshInterval}
					/>
					<UsersCreateButton />
				</div>
			</header>
			<UsersTable
				renderToolbar={(columnMenu) => (
					<UsersFilterBar endActions={columnMenu} />
				)}
			/>
			<Pagination />
			{isUserDialogOpen && (
				<Suspense fallback={null}>
					<UserDialog />
				</Suspense>
			)}
			{isQRCodeDialogOpen && (
				<Suspense fallback={null}>
					<QRCodeDialog />
				</Suspense>
			)}
			<UserActionDialog action="reset" />
			<UserActionDialog action="revoke" />
			{isQuickEditOpen && (
				<Suspense fallback={null}>
					<UserQuickEditModal />
				</Suspense>
			)}
		</div>
	);
};

export default UsersPage;
