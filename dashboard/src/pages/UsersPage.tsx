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
import { type FC, lazy, Suspense, useEffect, useRef } from "react";
import { useTranslation } from "react-i18next";
import { useSearchParams } from "react-router-dom";
import { AdminStatus } from "types/Admin";
import type { Status } from "types/User";

const UserDialog = lazy(async () => ({
	default: (await import("components/UserDialog")).UserDialog,
}));
const QRCodeDialog = lazy(async () => ({
	default: (await import("components/QRCodeDialog")).QRCodeDialog,
}));

export const UsersPage: FC = () => {
	const { t, i18n } = useTranslation();
	const isRTL = i18n.dir(i18n.language) === "rtl";
	const loading = useDashboard((state) => state.loading);
	const filters = useDashboard((state) => state.filters);
	const onFilterChange = useDashboard((state) => state.onFilterChange);
	const refetchUsers = useDashboard((state) => state.refetchUsers);
	const [searchParams, setSearchParams] = useSearchParams();
	const urlHydratedRef = useRef(false);
	const isUserDialogOpen = useDashboard(
		(state) => state.isCreatingNewUser || Boolean(state.editingUser),
	);
	const isQRCodeDialogOpen = useDashboard(
		(state) => state.QRcodeLinks !== null,
	);
	const { userData, getUserIsPending } = useGetUser();
	const isAdminDisabled = userData.status === AdminStatus.Disabled;

	const { autoRefreshInterval, setAutoRefreshInterval, refreshOnlineUsers } =
		useOnlineUsersPolling({
			disabled: getUserIsPending || isAdminDisabled,
		});

	useEffect(() => {
		if (getUserIsPending || isAdminDisabled || urlHydratedRef.current) return;
		urlHydratedRef.current = true;
		const patch: Record<string, unknown> = {};
		const q = searchParams.get("q");
		if (q) patch.search = q;
		const status = searchParams.get("status") as Status | null;
		if (status) patch.status = status;
		const sort = searchParams.get("sort");
		if (sort) patch.sort = sort;
		const offsetRaw = searchParams.get("offset");
		if (
			offsetRaw &&
			Number.isInteger(Number(offsetRaw)) &&
			Number(offsetRaw) >= 0
		) {
			patch.offset = Number(offsetRaw);
		}
		const limitRaw = searchParams.get("limit");
		if (
			limitRaw &&
			Number.isInteger(Number(limitRaw)) &&
			Number(limitRaw) > 0
		) {
			patch.limit = Number(limitRaw);
		}
		const serviceRaw = searchParams.get("service");
		if (
			serviceRaw &&
			Number.isInteger(Number(serviceRaw)) &&
			Number(serviceRaw) > 0
		) {
			patch.serviceId = Number(serviceRaw);
		}
		const owner = searchParams.get("owner");
		if (owner) patch.owner = owner;
		const groups = searchParams.getAll("group").filter(Boolean);
		if (groups.length > 0) patch.groups = groups;
		const tags = searchParams.getAll("tag").filter(Boolean);
		if (tags.length > 0) patch.tags = tags;
		if (searchParams.get("tag_all") === "1") patch.tagMatchAll = true;
		const adv = searchParams.getAll("adv").filter(Boolean);
		if (adv.length > 0) patch.advancedFilters = adv;
		if (Object.keys(patch).length > 0) {
			onFilterChange(patch);
		}
	}, [getUserIsPending, isAdminDisabled, onFilterChange, searchParams]);

	useEffect(() => {
		if (!urlHydratedRef.current) return;
		const next = new URLSearchParams();
		if (filters.search?.trim()) next.set("q", filters.search.trim());
		if (filters.status) next.set("status", filters.status);
		if (filters.sort && filters.sort !== "-created_at") {
			next.set("sort", filters.sort);
		}
		if (filters.offset && filters.offset > 0) {
			next.set("offset", String(filters.offset));
		}
		if (filters.limit && filters.limit !== 30) {
			next.set("limit", String(filters.limit));
		}
		if (filters.serviceId) next.set("service", String(filters.serviceId));
		if (filters.owner) next.set("owner", filters.owner);
		for (const groupId of filters.groups ?? []) {
			next.append("group", groupId);
		}
		for (const tag of filters.tags ?? []) {
			next.append("tag", tag);
		}
		if (filters.tagMatchAll) next.set("tag_all", "1");
		for (const advKey of filters.advancedFilters ?? []) {
			next.append("adv", advKey);
		}
		if (next.toString() !== searchParams.toString()) {
			setSearchParams(next, { replace: true });
		}
	}, [filters, searchParams, setSearchParams]);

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
			className="flex flex-col items-stretch gap-4 pb-6 min-[769px]:pb-1"
		>
			<PageHeader
				title={t("users")}
				actions={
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
				}
			/>
			<UsersTable
				renderToolbar={(columnMenu, statusBreakdown) => (
					<UsersFilterBar
						endActions={columnMenu}
						statusBreakdown={statusBreakdown}
					/>
				)}
			/>
			<Pagination loading={loading} />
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
		</div>
	);
};

export default UsersPage;
