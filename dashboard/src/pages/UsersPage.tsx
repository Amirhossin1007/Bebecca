import { Pagination } from "components/Pagination";
import { UsersTable } from "components/UsersTable";
import { PageHeader, PageLoadingSkeleton } from "components/ui";
import { UsersCreateButton, UsersFilterBar } from "components/users";
import { RefreshSplitButton } from "components/users/RefreshSplitButton";
import { UserActionDialog } from "components/users/UserActionDialog";
import { useOnlineUsersPolling } from "components/users/useOnlineUsersPolling";
import { useDashboard } from "contexts/DashboardContext";
import useGetUser from "hooks/useGetUser";
import { cn } from "lib/cn";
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

const latinCount = new Intl.NumberFormat("en-US", {
	maximumFractionDigits: 0,
});

export const UsersPage: FC = () => {
	const { t, i18n } = useTranslation();
	const isRTL = i18n.dir(i18n.language) === "rtl";
	const loading = useDashboard((state) => state.loading);
	const totalUsers = useDashboard((state) => state.users.total);
	const onlineUsers = useDashboard((state) => state.users.online_total ?? 0);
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
				<div className="flex min-w-0 flex-col gap-1">
					<h1 className="text-[19px] font-bold leading-tight tracking-[-0.02em] text-panel-text min-[769px]:text-[22px]">
						{t("users")}
					</h1>
					<div className="flex flex-wrap items-center gap-x-2 gap-y-0.5 text-[12px] font-medium text-panel-text-muted">
						<span
							aria-hidden="true"
							className={cn(
								"size-[7px] shrink-0 rounded-full",
								autoRefreshInterval > 0
									? "bg-emerald-500 shadow-[0_0_6px_rgba(34,197,94,0.45)]"
									: "bg-panel-text-muted/45",
							)}
							style={
								autoRefreshInterval > 0
									? { animation: "livePulse 3.5s ease-in-out infinite" }
									: undefined
							}
						/>
						<span className="inline-flex items-center gap-1">
							<span>{t("onlineStatus.online")}:</span>
							<span
								dir="ltr"
								className="font-semibold text-panel-text-secondary rb-tabular tabular-nums [unicode-bidi:isolate]"
							>
								{latinCount.format(onlineUsers)}
							</span>
						</span>
						<span aria-hidden="true" className="text-panel-border-strong">
							·
						</span>
						<span className="inline-flex items-center gap-1">
							<span>{t("usersTable.total")}:</span>
							<span
								dir="ltr"
								className="font-semibold text-panel-text-secondary rb-tabular tabular-nums [unicode-bidi:isolate]"
							>
								{latinCount.format(totalUsers)}
							</span>
						</span>
					</div>
				</div>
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
