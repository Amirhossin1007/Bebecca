import type { SortingState } from "@tanstack/react-table";
import { AddTrafficDialog } from "components/AddTrafficDialog";
import { ConfirmDialog, DeleteConfirmDialog } from "components/dialogs/ConfirmDialog";
import { DataTable } from "components/ui";
import { Button } from "components/ui/button";
import { DataTableColumnMenu } from "components/ui/DataTableColumnMenu";
import { toast } from "components/ui/sonner";
import { UsersOverviewBand } from "components/users/UsersOverviewBand";
import { useDashboard } from "contexts/DashboardContext";
import { useBreakpointValue } from "hooks/useBreakpointValue";
import useGetUser from "hooks/useGetUser";
import { usePersistedColumnVisibility } from "hooks/usePersistedColumnVisibility";
import { cn } from "lib/cn";
import { Ban, Check, Lock, RefreshCw, Trash2, Unlink } from "lucide-react";
import {
	type ComponentPropsWithoutRef,
	type FC,
	type ReactNode,
	useCallback,
	useEffect,
	useMemo,
	useState,
} from "react";
import { useTranslation } from "react-i18next";
import { AdminRole, AdminStatus, UserPermissionToggle } from "types/Admin";
import type { UserListItem } from "types/User";
import {
	canDeleteUserByTrafficCap,
	canViewUserTraffic,
	isUserManagementLocked,
} from "utils/adminTraffic";
import {
	nextUsersFiltersForOverview,
	usersOverviewSelection,
} from "utils/usersOverview";
import { UserExpandedRow } from "./users/table/UserExpandedRow";
import { UserIPsModal } from "./users/table/UserIPsModal";
import {
	toMenuItems,
	UserRowActionButtons,
} from "./users/table/UserRowActionButtons";
import { UsersEmptyState } from "./users/table/UsersEmptyState";
import { useUserColumns } from "./users/table/useUserColumns";
import { useUserRowActions } from "./users/table/useUserRowActions";
import { useUsersBulkActions } from "./users/table/useUsersBulkActions";

type UsersTableProps = ComponentPropsWithoutRef<"div"> & {
	toolbar?: ReactNode;
	renderToolbar?: (endActions: ReactNode) => ReactNode;
	headerActions?: ReactNode;
};

export const UsersTable: FC<UsersTableProps> = ({
	toolbar,
	renderToolbar,
	headerActions,
	...props
}) => {
	const filters = useDashboard((state) => state.filters);
	const onFilterChange = useDashboard((state) => state.onFilterChange);
	const usersResponse = useDashboard((state) => state.users);
	const onEditingUser = useDashboard((state) => state.onEditingUser);
	const loading = useDashboard((state) => state.loading);

	const { t, i18n } = useTranslation();
	const isDesktop = useBreakpointValue({ base: false, md: true }) ?? false;
	const isRTL = i18n.dir(i18n.language) === "rtl";
	const locale = i18n.language || "en";

	const notify = useCallback(
		(
			title: string,
			status: "success" | "error",
			options?: { description?: string; duration?: number },
		) =>
			toast[status](title, {
				description: options?.description,
				duration: options?.duration ?? 2500,
			}),
		[],
	);

	const { userData } = useGetUser();
	const hasPrivilegedRole =
		userData.role === AdminRole.Sudo || userData.role === AdminRole.FullAccess;
	const hasFullAccess = userData.role === AdminRole.FullAccess;
	const userManagementLocked = isUserManagementLocked(
		userData,
		filters.serviceId,
	);
	const canViewTraffic = canViewUserTraffic(userData);
	const isAdminDisabled = Boolean(
		!hasPrivilegedRole && userData.status === AdminStatus.Disabled,
	);
	const canCreateUsers =
		hasFullAccess ||
		Boolean(userData.permissions?.users?.[UserPermissionToggle.Create]);
	const canDeleteUsers =
		hasFullAccess ||
		Boolean(userData.permissions?.users?.[UserPermissionToggle.Delete]);
	const canResetUsage =
		hasFullAccess ||
		Boolean(userData.permissions?.users?.[UserPermissionToggle.ResetUsage]);
	const canRevokeSub =
		hasFullAccess ||
		Boolean(userData.permissions?.users?.[UserPermissionToggle.Revoke]);

	const canOpenUserDialog =
		!isAdminDisabled && (canCreateUsers || hasFullAccess);
	const canToggleUserStatus =
		!isAdminDisabled &&
		(canCreateUsers || hasFullAccess || userManagementLocked);
	const canMutateUsers =
		!isAdminDisabled && canCreateUsers && !userManagementLocked;
	const canDeleteUserActions = !isAdminDisabled && canDeleteUsers;
	const canResetUsageActions =
		!isAdminDisabled &&
		canResetUsage &&
		canViewTraffic &&
		!userManagementLocked;
	const canRevokeSubActions =
		!isAdminDisabled && canRevokeSub && !userManagementLocked;

	const rowsToRender = filters.limit || 10;
	const compactRowActions = rowsToRender > 20;
	const isFiltered = usersResponse.users.length !== usersResponse.total;
	const hasUsageScopeFilter = Boolean(
		filters.search?.trim() ||
			filters.status ||
			(filters.advancedFilters && filters.advancedFilters.length > 0) ||
			filters.owner ||
			filters.serviceId,
	);

	const [expandedUsername, setExpandedUsername] = useState<string | null>(null);
	const [selectedUsernames, setSelectedUsernames] = useState<string[]>([]);
	const [userPendingDelete, setUserPendingDelete] =
		useState<UserListItem | null>(null);

	const visibleUsernameSet = useMemo(
		() => new Set(usersResponse.users.map((user) => user.username)),
		[usersResponse.users],
	);
	const selectedUsernameSet = useMemo(
		() => new Set(selectedUsernames),
		[selectedUsernames],
	);
	const selectedUsers = useMemo(
		() =>
			usersResponse.users.filter((user) =>
				selectedUsernameSet.has(user.username),
			),
		[usersResponse.users, selectedUsernameSet],
	);

	useEffect(() => {
		setSelectedUsernames((prev) =>
			prev.filter((username) => visibleUsernameSet.has(username)),
		);
	}, [visibleUsernameSet]);

	const statusBreakdown = useMemo(() => {
		if (usersResponse.status_breakdown) {
			return usersResponse.status_breakdown;
		}
		const summary: Record<string, number> = {};
		usersResponse.users.forEach((user) => {
			summary[user.status] = (summary[user.status] ?? 0) + 1;
		});
		return summary;
	}, [usersResponse.status_breakdown, usersResponse.users]);

	const {
		contextAction,
		trafficUser,
		setTrafficUser,
		ipDialog,
		setIPDialog,
		handleAddTraffic,
		handleCopyIPs,
		handleDeleteUser,
		getUserRowActions,
	} = useUserRowActions({
		userData,
		canOpenUserDialog,
		canViewTraffic,
		canToggleUserStatus,
		canResetUsageActions,
		canRevokeSubActions,
		canMutateUsers,
		canDeleteUserActions,
		notify,
		onRequestDelete: setUserPendingDelete,
	});

	const bulk = useUsersBulkActions({
		selectedUsers,
		userData,
		notify,
		onClearSelection: () => setSelectedUsernames([]),
	});

	const userColumns = useUserColumns({
		canOpenUserDialog,
		canViewTraffic,
		hasPrivilegedRole,
	});

	const userSorting = useMemo<SortingState>(() => {
		const currentSort = filters.sort || "";
		const desc = currentSort.startsWith("-");
		const id = desc ? currentSort.slice(1) : currentSort;
		if (!id) return [];
		return [{ id, desc }];
	}, [filters.sort]);

	const [columnVisibility, setColumnVisibility] =
		usePersistedColumnVisibility("users");

	const filteredUsageTotal = usersResponse.usage_total ?? null;
	const activeUsersCount =
		statusBreakdown.active !== undefined && statusBreakdown.active > 0
			? statusBreakdown.active
			: (usersResponse.active_total ?? statusBreakdown.active ?? 0);
	const usageForSummary = canViewTraffic ? filteredUsageTotal : null;

	return (
		<div
			dir={isRTL ? "rtl" : "ltr"}
			data-dir={isRTL ? "rtl" : "ltr"}
			{...props}
			className={cn(
				"flex flex-col items-stretch gap-4",
				selectedUsers.length > 0 ? "pb-32 md:pb-24" : "pb-0",
			)}
		>
			<AddTrafficDialog
				target={
					trafficUser ? { kind: "user", name: trafficUser.username } : null
				}
				onClose={() => setTrafficUser(null)}
				onApply={(deltaBytes) =>
					trafficUser
						? handleAddTraffic(trafficUser, deltaBytes)
						: Promise.resolve()
				}
			/>

			<div className="overflow-hidden rounded-[20px] border border-panel-border bg-panel-surface">
				<UsersOverviewBand
					bare
					selection={usersOverviewSelection(filters)}
					onSelect={(target) =>
						onFilterChange(nextUsersFiltersForOverview(filters, target))
					}
					total={usersResponse.total}
					usersLimit={usersResponse.users_limit ?? null}
					active={activeUsersCount}
					online={usersResponse.online_total ?? 0}
					usage={usageForSummary}
					usageLabel={
						hasUsageScopeFilter
							? t("usersTable.filteredUsage")
							: t("usersTable.listUsage")
					}
					breakdown={
						statusBreakdown as Partial<
							Record<
								"active" | "expired" | "limited" | "on_hold" | "disabled",
								number
							>
						>
					}
					locale={locale}
				/>

				<div className="border-t border-panel-border p-3 sm:p-4">
					{renderToolbar ? (
						renderToolbar(
							<DataTableColumnMenu
								columns={userColumns}
								visibility={columnVisibility}
								onChange={setColumnVisibility}
							/>,
						)
					) : (
						<div className="flex flex-wrap items-center gap-2">
							<div className="min-w-0 max-sm:contents sm:flex-[1_1_240px]">
								{toolbar}
							</div>
							<div className="flex shrink-0 flex-row items-center gap-1">
								<DataTableColumnMenu
									columns={userColumns}
									visibility={columnVisibility}
									onChange={setColumnVisibility}
								/>
								{headerActions}
							</div>
						</div>
					)}
				</div>
			</div>

			<div className="relative">
				<div
					aria-hidden={isAdminDisabled ? true : undefined}
					className={cn(
						"flex flex-col gap-3",
						isAdminDisabled && "pointer-events-none select-none opacity-40",
					)}
				>
					<DataTable
						ariaLabel={t("users")}
						data={usersResponse.users}
						columns={userColumns}
						getRowId={(user) => user.username}
						loading={loading}
						loadingRows={rowsToRender}
						emptyState={
							<UsersEmptyState
								isFiltered={isFiltered}
								isCreateDisabled={
									isAdminDisabled || !canCreateUsers || userManagementLocked
								}
							/>
						}
						enableSelection
						columnVisibility={columnVisibility}
						selectedRowIds={selectedUsernames}
						selectedRows={selectedUsers}
						selectedCount={selectedUsers.length}
						onSelectionChange={(rowIds) => setSelectedUsernames(rowIds)}
						rowActions={getUserRowActions}
						renderRowActions={(user) => (
							<UserRowActionButtons
								user={user}
								isRTL={isRTL}
								menuActions={toMenuItems(getUserRowActions(user), user)}
								onEdit={
									canOpenUserDialog &&
									!isUserManagementLocked(userData, user.service_id)
										? () => onEditingUser(user)
										: undefined
								}
								onDelete={
									canDeleteUserActions &&
									canDeleteUserByTrafficCap(userData, user)
										? () => handleDeleteUser(user)
										: undefined
								}
							/>
						)}
						actionsDisplay={compactRowActions ? "menu" : "inline"}
						actionsPlacement="end"
						actionsColumnWidth={compactRowActions ? "64px" : "max-content"}
						actionsAlwaysVisible
						onRowClick={
							isDesktop
								? (user) =>
										setExpandedUsername((current) =>
											current === user.username ? null : user.username,
										)
								: undefined
						}
						isRowExpanded={
							isDesktop
								? (user) => expandedUsername === user.username
								: undefined
						}
						renderExpandedRow={
							isDesktop
								? (user) => (
										<UserExpandedRow
											user={user}
											columns={userColumns}
											rowActions={getUserRowActions(user)}
											isRTL={isRTL}
											onEdit={
												canOpenUserDialog &&
												!isUserManagementLocked(userData, user.service_id)
													? () => onEditingUser(user)
													: undefined
											}
											onDelete={
												canDeleteUserActions &&
												canDeleteUserByTrafficCap(userData, user)
													? () => handleDeleteUser(user)
													: undefined
											}
										/>
									)
								: undefined
						}
						sorting={userSorting}
						manualSorting
						showSortMenu={false}
						dir={isRTL ? "rtl" : "ltr"}
						selectedLabel={t("usersTable.selectedCount", {
							count: selectedUsers.length,
						})}
						renderBulkActions={() => (
							<>
								{canToggleUserStatus && (
									<Button
										onClick={bulk.handleBulkDisable}
										disabled={
											Boolean(bulk.bulkAction) ||
											bulk.selectedUsersManagementLocked ||
											bulk.bulkDisableTargets.length === 0
										}
										variant="outline"
										size="sm"
										loading={bulk.bulkAction === "disable"}
										className="rounded-[12px]"
									>
										<Ban className="size-4 md:size-5" />
										{t("usersTable.disableUser")}
									</Button>
								)}
								{canToggleUserStatus && (
									<Button
										onClick={bulk.handleBulkEnable}
										disabled={
											Boolean(bulk.bulkAction) ||
											bulk.selectedUsersManagementLocked ||
											bulk.bulkEnableTargets.length === 0
										}
										variant="outline"
										size="sm"
										loading={bulk.bulkAction === "enable"}
										className="rounded-[12px]"
									>
										<Check className="size-4" />
										{t("usersTable.enableUser")}
									</Button>
								)}
								{canResetUsageActions && (
									<Button
										onClick={() => bulk.setIsBulkResetOpen(true)}
										disabled={
											Boolean(bulk.bulkAction) ||
											bulk.selectedUsersManagementLocked ||
											selectedUsers.length === 0
										}
										variant="outline"
										size="sm"
										loading={bulk.bulkAction === "reset"}
										className="rounded-[12px]"
									>
										<RefreshCw className="size-4 md:size-5" />
										{t("usersTable.resetUsage")}
									</Button>
								)}
								{canRevokeSubActions && (
									<Button
										onClick={bulk.handleBulkRevoke}
										disabled={
											Boolean(bulk.bulkAction) ||
											bulk.selectedUsersManagementLocked ||
											selectedUsers.length === 0
										}
										variant="outline"
										size="sm"
										loading={bulk.bulkAction === "revoke"}
										className="rounded-[12px]"
									>
										<Unlink className="size-4 md:size-5" />
										{t("usersTable.revokeSub")}
									</Button>
								)}
								{canDeleteUserActions && (
									<DeleteConfirmDialog
										description={t("usersTable.bulkDeletePrompt")}
										onConfirm={bulk.handleBulkDelete}
									>
										<Button
											disabled={
												Boolean(bulk.bulkAction) ||
												bulk.bulkDeleteTargets.length === 0
											}
											variant="outline"
											size="sm"
											loading={bulk.bulkAction === "delete"}
											className="rounded-[12px] border-destructive/50 bg-transparent text-destructive min-[769px]:hover:bg-destructive/10"
										>
											<Trash2 className="size-4" />
											{t("delete")}
										</Button>
									</DeleteConfirmDialog>
								)}
							</>
						)}
						tableProps={{
							className:
								"w-full [table-layout:fixed] [&_th]:px-2 [&_td]:px-2 [&_th]:py-2.5 [&_td]:py-2.5 [&_th]:align-middle [&_td]:align-middle xl:[&_th]:px-2.5 xl:[&_td]:px-2.5",
						}}
					/>
				</div>
				{isAdminDisabled && (
					<div className="absolute inset-0 z-[overlay] flex flex-col items-center justify-center bg-panel-main/85 px-6 py-8 text-center">
						<Lock className="mb-6 size-16 text-destructive md:size-20" />
						<p className="mb-3 text-xl font-bold text-panel-text">
							{t("usersTable.adminDisabledTitle")}
						</p>
						<p className="max-w-[480px] text-panel-text-secondary">
							{userData.disabled_reason ||
								t("usersTable.adminDisabledDescription")}
						</p>
					</div>
				)}
			</div>

			<UserIPsModal
				ipDialog={ipDialog}
				loading={contextAction === "ips"}
				onClose={() => setIPDialog(null)}
				onCopyIPs={handleCopyIPs}
			/>

			<ConfirmDialog
				open={Boolean(userPendingDelete)}
				onClose={() => setUserPendingDelete(null)}
				onConfirm={async () => {
					if (!userPendingDelete) return;
					await handleDeleteUser(userPendingDelete);
					setUserPendingDelete(null);
				}}
				title={t("common.confirmAction")}
				description={t("deleteUser.prompt", {
					username: userPendingDelete?.username ?? "",
				})}
				confirmLabel={t("delete")}
				colorScheme="red"
			/>

			<ConfirmDialog
				open={bulk.isBulkResetOpen}
				onClose={() => bulk.setIsBulkResetOpen(false)}
				onConfirm={bulk.handleBulkReset}
				title={t("usersTable.resetUsage")}
				description={t("usersTable.bulkResetPrompt", {
					count: selectedUsers.length,
				})}
				confirmLabel={t("reset")}
				loading={bulk.bulkAction === "reset"}
				isConfirmDisabled={selectedUsers.length === 0}
			/>
		</div>
	);
};
