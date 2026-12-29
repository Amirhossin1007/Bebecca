import type { SortingState } from "@tanstack/react-table";
import {
	ConfirmDialog,
	DeleteConfirmDialog,
} from "components/dialogs/ConfirmDialog";
import { BulkActionBar } from "components/ui";
import type { BulkActionCapsuleItem } from "components/ui/BulkActionBar";
import { Button } from "components/ui/button";
import { toast } from "components/ui/sonner";
import { UsersOverviewBand } from "components/users/UsersOverviewBand";
import { useDashboard } from "contexts/DashboardContext";
import useGetUser from "hooks/useGetUser";
import { cn } from "lib/cn";
import {
	AlertCircle,
	Ban,
	Check,
	Lock,
	RefreshCw,
	Trash2,
	Unlink,
} from "lucide-react";
import {
	type ComponentPropsWithoutRef,
	type FC,
	lazy,
	type ReactNode,
	Suspense,
	useCallback,
	useEffect,
	useMemo,
	useRef,
	useState,
} from "react";
import { Trans, useTranslation } from "react-i18next";
import { AdminRole, AdminStatus, UserPermissionToggle } from "types/Admin";
import type { UserListItem } from "types/User";
import { canViewUserTraffic, isUserManagementLocked } from "utils/adminTraffic";
import { formatLocalizedNumber } from "utils/userFormatting";
import {
	nextUsersFiltersForOverview,
	type UsersOverviewTarget,
	usersOverviewSelection,
} from "utils/usersOverview";
import { CustomizeUserView } from "./users/table/CustomizeUserView";
import { UserDetailsModal } from "./users/table/UserDetailsModal";
import { UserIPsModal } from "./users/table/UserIPsModal";
import {
	toMenuItems,
	UserRowActionButtons,
} from "./users/table/UserRowActionButtons";
import { UsersDataTable } from "./users/table/UsersDataTable";
import { UsersEmptyState } from "./users/table/UsersEmptyState";
import { useUserColumns } from "./users/table/useUserColumns";
import { useUserRowActions } from "./users/table/useUserRowActions";
import { useUsersBulkActions } from "./users/table/useUsersBulkActions";
import {
	getAllowedUserViewFields,
	readUserView,
	resolveActiveDesktopOptionalFields,
	type UserViewPreferences,
	writeUserView,
} from "./users/table/userViewPreferences";

type UsersTableProps = ComponentPropsWithoutRef<"div"> & {
	toolbar?: ReactNode;
	renderToolbar?: (endActions: ReactNode) => ReactNode;
	headerActions?: ReactNode;
};

const EMPTY_STRING_ARRAY: string[] = [];
const EMPTY_SORTING: SortingState = [];

const UserUsageModal = lazy(async () => ({
	default: (await import("./users/table/UserUsageModal")).UserUsageModal,
}));

export const UsersTable: FC<UsersTableProps> = ({
	toolbar,
	renderToolbar,
	headerActions,
	...props
}) => {
	const filters = useDashboard((state) => state.filters);
	const onFilterChange = useDashboard((state) => state.onFilterChange);
	const usersResponse = useDashboard((state) => state.users);
	const usersError = useDashboard((state) => state.usersError);
	const refetchUsers = useDashboard((state) => state.refetchUsers);
	const onEditingUser = useDashboard((state) => state.onEditingUser);
	const loading = useDashboard((state) => state.loading);
	const isDialogOverlayOpen = useDashboard((state) =>
		Boolean(
			state.isCreatingNewUser ||
				state.editingUser ||
				state.QRcodeLinks !== null ||
				state.resetUsageUser ||
				state.revokeSubscriptionUser,
		),
	);

	const { t, i18n } = useTranslation();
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
	const canDeleteUserActions = !isAdminDisabled && canDeleteUsers;
	const canResetUsageActions =
		!isAdminDisabled &&
		canResetUsage &&
		canViewTraffic &&
		!userManagementLocked;
	const canRevokeSubActions =
		!isAdminDisabled && canRevokeSub && !userManagementLocked;

	const rowsToRender = filters.limit || 20;
	const currentPageIndex = Math.floor(
		(filters.offset ?? 0) / Math.max(rowsToRender, 1),
	);
	const pageSignature = `${currentPageIndex}:${rowsToRender}`;
	const compactRowActions = false;
	const hasUsageScopeFilter = Boolean(
		filters.search?.trim() ||
			filters.status ||
			(filters.advancedFilters && filters.advancedFilters.length > 0) ||
			filters.owner ||
			filters.serviceId,
	);
	const hasAnyActiveFilter = Boolean(
		hasUsageScopeFilter ||
			(filters.groups && filters.groups.length > 0) ||
			(filters.tags && filters.tags.length > 0),
	);
	const isFiltered =
		hasAnyActiveFilter || usersResponse.users.length !== usersResponse.total;

	const tableSectionRef = useRef<HTMLDivElement>(null);
	const previousPageRef = useRef({
		index: currentPageIndex,
		size: rowsToRender,
	});
	const pendingPageScrollRef = useRef(false);
	const [pageDirection, setPageDirection] = useState<"next" | "prev" | "jump">(
		"jump",
	);

	const [inspectedUsername, setInspectedUsername] = useState<string | null>(
		null,
	);
	const [viewportWidth, setViewportWidth] = useState<number>(() =>
		typeof window !== "undefined" ? window.innerWidth : 1440,
	);
	useEffect(() => {
		if (typeof window === "undefined") return undefined;
		const onResize = () => setViewportWidth(window.innerWidth);
		onResize();
		window.addEventListener("resize", onResize);
		return () => window.removeEventListener("resize", onResize);
	}, []);
	const [selectedUsernames, setSelectedUsernames] =
		useState<string[]>(EMPTY_STRING_ARRAY);
	const [userPendingDelete, setUserPendingDelete] =
		useState<UserListItem | null>(null);

	useEffect(() => {
		const previous = previousPageRef.current;
		if (previous.index !== currentPageIndex || previous.size !== rowsToRender) {
			const direction =
				previous.size === rowsToRender
					? currentPageIndex > previous.index
						? "next"
						: "prev"
					: "jump";
			previousPageRef.current = {
				index: currentPageIndex,
				size: rowsToRender,
			};
			setPageDirection(direction);
			setInspectedUsername(null);
			pendingPageScrollRef.current = true;
		}
		if (!pendingPageScrollRef.current || loading) return;
		pendingPageScrollRef.current = false;
		const element = tableSectionRef.current;
		if (!element || typeof window === "undefined") return;
		const rect = element.getBoundingClientRect();
		if (rect.top < 72) {
			const reduceMotion = window.matchMedia?.(
				"(prefers-reduced-motion: reduce)",
			).matches;
			window.scrollTo({
				top: Math.max(0, window.scrollY + rect.top - 72),
				behavior: reduceMotion ? "auto" : "smooth",
			});
		}
	}, [currentPageIndex, loading, rowsToRender]);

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
		setSelectedUsernames((prev) => {
			if (prev.length === 0) return prev;
			const next = prev.filter((username) => visibleUsernameSet.has(username));
			return next.length === prev.length ? prev : next;
		});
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

	const handleInspectUser = useCallback((user: UserListItem) => {
		setInspectedUsername(user.username);
	}, []);

	const {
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
	} = useUserRowActions({
		userData,
		canOpenUserDialog,
		canViewTraffic,
		canToggleUserStatus,
		canResetUsageActions,
		canRevokeSubActions,
		canDeleteUserActions,
		notify,
		onRequestDelete: setUserPendingDelete,
		onViewDetails: handleInspectUser,
	});

	const bulk = useUsersBulkActions({
		selectedUsers,
		userData,
		notify,
		onClearSelection: () => setSelectedUsernames(EMPTY_STRING_ARRAY),
	});

	const userColumns = useUserColumns({
		canViewTraffic,
		hasPrivilegedRole,
		onViewDetails: handleInspectUser,
	});

	const userSorting = useMemo<SortingState>(() => {
		const currentSort = filters.sort || "";
		const desc = currentSort.startsWith("-");
		const id = desc ? currentSort.slice(1) : currentSort;
		if (!id) return EMPTY_SORTING;
		return [{ id, desc }];
	}, [filters.sort]);

	const handleTableSortingChange = useCallback(
		(next: SortingState) => {
			const item = next[0];
			onFilterChange({
				sort: item ? `${item.desc ? "-" : ""}${item.id}` : "-created_at",
				offset: 0,
			});
		},
		[onFilterChange],
	);

	const viewStorageUsername = userData.username || "default";
	const [userViewPrefs, setUserViewPrefs] = useState<UserViewPreferences>(() =>
		readUserView(viewStorageUsername),
	);
	useEffect(() => {
		setUserViewPrefs(readUserView(viewStorageUsername));
	}, [viewStorageUsername]);

	const allowedViewFields = useMemo(
		() => getAllowedUserViewFields(canViewTraffic, hasPrivilegedRole),
		[canViewTraffic, hasPrivilegedRole],
	);

	const activeDesktopOptionalFields = useMemo(
		() =>
			resolveActiveDesktopOptionalFields(
				userViewPrefs,
				viewportWidth,
				allowedViewFields,
			),
		[allowedViewFields, userViewPrefs, viewportWidth],
	);

	const activeMobileExpandedFields = useMemo(() => {
		const allowed = new Set(allowedViewFields);
		return userViewPrefs.mobileExpanded.filter((id) => allowed.has(id));
	}, [allowedViewFields, userViewPrefs.mobileExpanded]);

	const handleApplyUserView = useCallback(
		(next: UserViewPreferences) => {
			setUserViewPrefs(next);
			writeUserView(viewStorageUsername, next);
		},
		[viewStorageUsername],
	);

	const canEditRow = useCallback(
		(user: UserListItem) =>
			canOpenUserDialog && !isUserManagementLocked(userData, user.service_id),
		[canOpenUserDialog, userData],
	);

	const canCreateDisabled =
		isAdminDisabled || !canCreateUsers || userManagementLocked;

	const overviewSelection = useMemo(
		() => usersOverviewSelection(filters),
		[filters],
	);

	const handleOverviewSelect = useCallback(
		(target: UsersOverviewTarget) => {
			onFilterChange(nextUsersFiltersForOverview(filters, target));
		},
		[filters, onFilterChange],
	);

	const inspectedUser = useMemo(
		() =>
			inspectedUsername
				? (usersResponse.users.find(
						(user) => user.username === inspectedUsername,
					) ?? null)
				: null,
		[inspectedUsername, usersResponse.users],
	);

	const handleCloseInspector = useCallback(() => {
		setInspectedUsername(null);
	}, []);

	const handleSelectInspectedUser = useCallback((user: UserListItem) => {
		setInspectedUsername(user.username);
	}, []);

	const handleClearSelection = useCallback(() => {
		setSelectedUsernames(EMPTY_STRING_ARRAY);
	}, []);

	const handleEditUser = useCallback(
		(user: UserListItem) => {
			onEditingUser(user);
		},
		[onEditingUser],
	);

	const INLINE_ROW_ACTION_IDS = useMemo(
		() => new Set(["copy-subscription", "qr", "edit"]),
		[],
	);

	const buildCompactMenuActions = useCallback(
		(user: UserListItem) => toMenuItems(getUserRowActions(user), user),
		[getUserRowActions],
	);

	const buildFullMenuActions = useCallback(
		(user: UserListItem) => {
			const actions = getUserRowActions(user).filter(
				(action) => !INLINE_ROW_ACTION_IDS.has(action.id),
			);
			return toMenuItems(actions, user);
		},
		[INLINE_ROW_ACTION_IDS, getUserRowActions],
	);

	const renderRowActions = useCallback(
		(user: UserListItem, compact: boolean) => (
			<UserRowActionButtons
				user={user}
				isRTL={isRTL}
				menuOnly={compact}
				buildMenuActions={
					compact ? buildCompactMenuActions : buildFullMenuActions
				}
				hasMenuActions
				onViewDetails={handleInspectUser}
				onEditUser={canEditRow(user) ? handleEditUser : undefined}
			/>
		),
		[
			buildCompactMenuActions,
			buildFullMenuActions,
			canEditRow,
			handleEditUser,
			handleInspectUser,
			isRTL,
		],
	);

	const handleClearFiltersFromEmpty = useCallback(() => {
		onFilterChange({
			search: "",
			status: undefined,
			advancedFilters: EMPTY_STRING_ARRAY,
			serviceId: undefined,
			owner: undefined,
			groups: EMPTY_STRING_ARRAY,
			tags: EMPTY_STRING_ARRAY,
			tagMatchAll: false,
			offset: 0,
		});
	}, [onFilterChange]);

	const emptyStateNode = useMemo(
		() => (
			<UsersEmptyState
				isFiltered={isFiltered}
				isCreateDisabled={canCreateDisabled}
				onClearFilters={
					hasAnyActiveFilter ? handleClearFiltersFromEmpty : undefined
				}
			/>
		),
		[
			canCreateDisabled,
			handleClearFiltersFromEmpty,
			hasAnyActiveFilter,
			isFiltered,
		],
	);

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
				"flex flex-col items-stretch gap-3.5",
				selectedUsers.length > 0 ? "pb-32 md:pb-24" : "pb-6 md:pb-0",
			)}
		>
			<UsersOverviewBand
				selection={overviewSelection}
				onSelect={handleOverviewSelect}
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

			{renderToolbar ? (
				renderToolbar(
					<CustomizeUserView
						value={userViewPrefs}
						allowedFields={allowedViewFields}
						viewportWidth={viewportWidth}
						onApply={handleApplyUserView}
					/>,
				)
			) : (
				<div className="flex flex-wrap items-center gap-2">
					<div className="min-w-0 max-sm:contents sm:flex-[1_1_240px]">
						{toolbar}
					</div>
					<div className="flex shrink-0 flex-row items-center gap-1.5">
						<CustomizeUserView
							value={userViewPrefs}
							allowedFields={allowedViewFields}
							viewportWidth={viewportWidth}
							onApply={handleApplyUserView}
						/>
						{headerActions}
					</div>
				</div>
			)}

			<div ref={tableSectionRef} className="relative">
				<div
					aria-hidden={isAdminDisabled ? true : undefined}
					className={cn(
						"flex flex-col gap-3",
						isAdminDisabled && "pointer-events-none select-none opacity-40",
					)}
				>
					{usersError && !loading && usersResponse.users.length === 0 ? (
						<div
							role="alert"
							className="flex flex-col items-center justify-center gap-3 rounded-[20px] border border-panel-danger/35 bg-panel-surface px-6 py-10 text-center"
						>
							<div className="flex size-11 items-center justify-center rounded-[14px] bg-panel-danger/12 text-panel-danger">
								<AlertCircle aria-hidden="true" className="size-5" />
							</div>
							<div className="flex max-w-[420px] flex-col gap-1">
								<p className="text-sm font-semibold text-panel-text">
									{t("usersTable.loadError")}
								</p>
								<p className="text-xs leading-relaxed text-panel-text-secondary">
									{usersError}
								</p>
							</div>
							<Button
								type="button"
								variant="outline"
								size="sm"
								onClick={() => void refetchUsers(true)}
								className="h-9 gap-1.5 rounded-[12px] border-panel-border/85 bg-panel-surface px-4 text-xs font-semibold text-panel-text min-[769px]:hover:border-panel-border-strong min-[769px]:hover:bg-panel-elevated max-md:min-h-11"
							>
								<RefreshCw aria-hidden="true" className="size-3.5" />
								<span>{t("usersTable.retry")}</span>
							</Button>
						</div>
					) : (
						<>
							{usersError && !loading && usersResponse.users.length > 0 ? (
								<div
									role="alert"
									className="flex flex-wrap items-center justify-between gap-2.5 rounded-[16px] border border-panel-danger/35 bg-panel-danger/[0.08] px-3.5 py-2.5 text-start"
								>
									<div className="flex min-w-0 flex-1 items-center gap-2.5">
										<AlertCircle
											aria-hidden="true"
											className="size-4 shrink-0 text-panel-danger"
										/>
										<p className="min-w-0 truncate text-xs font-medium text-panel-text sm:text-[13px]">
											{t("usersTable.loadError")}
											{usersError ? ` — ${usersError}` : ""}
										</p>
									</div>
									<Button
										type="button"
										variant="outline"
										size="sm"
										onClick={() => void refetchUsers(true)}
										className="h-8 shrink-0 gap-1.5 rounded-[10px] border-panel-danger/35 bg-panel-surface px-3 text-xs font-semibold text-panel-danger min-[769px]:hover:border-panel-danger/55 min-[769px]:hover:bg-panel-danger/10 max-md:min-h-11"
									>
										<RefreshCw aria-hidden="true" className="size-3.5" />
										<span>{t("usersTable.retry")}</span>
									</Button>
								</div>
							) : null}
							<UsersDataTable
								users={usersResponse.users}
								columns={userColumns}
								activeOptionalFieldIds={activeDesktopOptionalFields}
								mobileExpandedFields={activeMobileExpandedFields}
								isCustomMode={userViewPrefs.mode === "custom"}
								loading={loading}
								loadingRows={rowsToRender}
								compactRowActions={compactRowActions}
								pageSignature={pageSignature}
								pageDirection={pageDirection}
								selectedUsernames={selectedUsernames}
								onSelectionChange={setSelectedUsernames}
								inspectedUsername={inspectedUsername}
								onInspectUser={handleInspectUser}
								sorting={userSorting}
								onSortingChange={handleTableSortingChange}
								getUserRowActions={getUserRowActions}
								renderRowActions={renderRowActions}
								canViewTraffic={canViewTraffic}
								emptyState={emptyStateNode}
								isRTL={isRTL}
							/>
						</>
					)}
				</div>

				{isAdminDisabled && (
					<div className="absolute inset-0 z-30 flex flex-col items-center justify-center rounded-[20px] bg-panel-main/85 px-6 py-8 text-center">
						<Lock
							aria-hidden="true"
							className="mb-6 size-16 text-destructive md:size-20"
						/>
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

			{(() => {
				const lockReason = bulk.selectedUsersManagementLocked
					? t("usersTable.bulkManagementLocked")
					: undefined;
				const noTargetsReason = t("usersTable.bulkNoEligibleTargets");
				const secondaryActions: BulkActionCapsuleItem[] = [];
				if (canToggleUserStatus) {
					const disabled =
						Boolean(bulk.bulkAction) ||
						bulk.selectedUsersManagementLocked ||
						bulk.bulkDisableTargets.length === 0;
					secondaryActions.push({
						id: "disable",
						label: t("usersTable.disableUser"),
						icon: <Ban aria-hidden="true" />,
						disabled,
						disabledReason:
							lockReason ??
							(bulk.bulkDisableTargets.length === 0
								? noTargetsReason
								: undefined),
						onClick: () => bulk.setPendingBulkConfirm("disable"),
					});
					const enableDisabled =
						Boolean(bulk.bulkAction) ||
						bulk.selectedUsersManagementLocked ||
						bulk.bulkEnableTargets.length === 0;
					secondaryActions.push({
						id: "enable",
						label: t("usersTable.enableUser"),
						icon: <Check aria-hidden="true" />,
						disabled: enableDisabled,
						disabledReason:
							lockReason ??
							(bulk.bulkEnableTargets.length === 0
								? noTargetsReason
								: undefined),
						onClick: () => bulk.setPendingBulkConfirm("enable"),
					});
				}
				if (canResetUsageActions) {
					const resetDisabled =
						Boolean(bulk.bulkAction) ||
						bulk.selectedUsersManagementLocked ||
						selectedUsers.length === 0;
					secondaryActions.push({
						id: "reset",
						label: t("usersTable.resetUsage"),
						icon: <RefreshCw aria-hidden="true" />,
						disabled: resetDisabled,
						disabledReason: lockReason,
						onClick: () => bulk.setIsBulkResetOpen(true),
					});
				}
				if (canRevokeSubActions) {
					const revokeDisabled =
						Boolean(bulk.bulkAction) ||
						bulk.selectedUsersManagementLocked ||
						selectedUsers.length === 0;
					secondaryActions.push({
						id: "revoke",
						label: t("usersTable.revokeSub"),
						icon: <Unlink aria-hidden="true" />,
						disabled: revokeDisabled,
						disabledReason: lockReason,
						onClick: () => bulk.setPendingBulkConfirm("revoke"),
					});
				}

				const deleteDisabled =
					Boolean(bulk.bulkAction) || bulk.bulkDeleteTargets.length === 0;
				const primaryActionNode = canDeleteUserActions ? (
					<DeleteConfirmDialog
						description={t("usersTable.bulkDeletePrompt")}
						onConfirm={bulk.handleBulkDelete}
					>
						<Button
							disabled={deleteDisabled}
							variant="outline"
							size="sm"
							loading={bulk.bulkAction === "delete"}
							title={
								bulk.bulkDeleteTargets.length === 0
									? t("usersTable.bulkManagementLocked")
									: undefined
							}
							className="h-8 rounded-full border-red-600/35 bg-red-600/[0.08] px-3 text-xs font-semibold text-red-700 dark:border-red-400/35 dark:bg-red-500/[0.08] dark:text-red-400 min-[769px]:hover:border-red-600/55 min-[769px]:hover:bg-red-600/14 min-[769px]:hover:text-red-700 dark:min-[769px]:hover:text-red-300 max-md:min-h-11"
						>
							<Trash2 aria-hidden="true" className="size-3.5" />
							<span>{t("delete")}</span>
						</Button>
					</DeleteConfirmDialog>
				) : secondaryActions[0] ? (
					(() => {
						const firstAction = secondaryActions.shift()!;
						return (
							<Button
								type="button"
								variant="outline"
								size="sm"
								disabled={firstAction.disabled}
								title={firstAction.disabledReason}
								onClick={firstAction.onClick}
								className="h-8 rounded-full border-panel-border/85 bg-panel-surface px-3 text-xs font-semibold text-panel-text min-[769px]:hover:border-panel-border-strong min-[769px]:hover:bg-panel-elevated max-md:min-h-11"
							>
								<span className="inline-flex size-3.5 items-center justify-center [&>svg]:size-3.5">
									{firstAction.icon}
								</span>
								<span>{firstAction.label}</span>
							</Button>
						);
					})()
				) : null;

				const isCapsuleHidden = Boolean(
					isDialogOverlayOpen ||
						inspectedUser ||
						ipDialog ||
						usageDialogUser ||
						userPendingDelete ||
						pendingConfirmAction ||
						bulk.isBulkResetOpen ||
						bulk.pendingBulkConfirm,
				);

				return (
					<BulkActionBar
						selectedCount={selectedUsers.length}
						onClear={handleClearSelection}
						selectedLabel={t("usersTable.selectedPageCount", {
							count: formatLocalizedNumber(selectedUsers.length, locale, {
								useGrouping: false,
							}),
						})}
						hidden={isCapsuleHidden}
						lockNote={lockReason}
						primaryAction={primaryActionNode}
						menuActions={secondaryActions}
					/>
				);
			})()}

			<UserDetailsModal
				open={Boolean(inspectedUser)}
				user={inspectedUser}
				users={usersResponse.users}
				isRTL={isRTL}
				canViewTraffic={canViewTraffic}
				hasPrivilegedRole={hasPrivilegedRole}
				getRowActions={getUserRowActions}
				onClose={handleCloseInspector}
				onSelectUser={handleSelectInspectedUser}
			/>

			<UserIPsModal
				ipDialog={ipDialog}
				loading={contextAction === "ips"}
				onClose={() => setIPDialog(null)}
				onCopyIPs={handleCopyIPs}
			/>

			{usageDialogUser ? (
				<Suspense fallback={null}>
					<UserUsageModal
						user={usageDialogUser}
						onClose={() => setUsageDialogUser(null)}
					/>
				</Suspense>
			) : null}

			<ConfirmDialog
				open={Boolean(userPendingDelete)}
				onClose={() => setUserPendingDelete(null)}
				onConfirm={async () => {
					if (!userPendingDelete) return;
					await handleDeleteUser(userPendingDelete);
					setUserPendingDelete(null);
				}}
				title={t("common.confirmAction")}
				description={
					<p className="text-[13px] leading-relaxed text-panel-text-secondary">
						<Trans
							components={{
								b: (
									<b
										dir="ltr"
										className="inline-block font-semibold text-panel-text [unicode-bidi:isolate]"
									/>
								),
							}}
						>
							{t("deleteUser.prompt", {
								username: userPendingDelete?.username ?? "",
							})}
						</Trans>
					</p>
				}
				confirmLabel={t("delete")}
				colorScheme="red"
			/>

			<ConfirmDialog
				open={bulk.isBulkResetOpen}
				onClose={() => bulk.setIsBulkResetOpen(false)}
				onConfirm={bulk.handleBulkReset}
				title={t("usersTable.resetUsage")}
				description={t("usersTable.bulkResetPrompt", {
					count: formatLocalizedNumber(selectedUsers.length, locale, {
						useGrouping: false,
					}),
				})}
				confirmLabel={t("reset")}
				loading={bulk.bulkAction === "reset"}
				isConfirmDisabled={selectedUsers.length === 0}
			/>

			<ConfirmDialog
				open={Boolean(pendingConfirmAction)}
				onClose={() => {
					if (!confirmActionBusy) setPendingConfirmAction(null);
				}}
				onConfirm={executePendingConfirmAction}
				title={
					pendingConfirmAction?.type === "disable"
						? t("usersTable.disableUser")
						: t("usersTable.enableUser")
				}
				description={
					pendingConfirmAction ? (
						<p className="text-[13px] leading-relaxed text-panel-text-secondary">
							<Trans
								components={{
									b: (
										<b
											dir="ltr"
											className="inline-block font-semibold text-panel-text [unicode-bidi:isolate]"
										/>
									),
								}}
							>
								{t(
									pendingConfirmAction.type === "disable"
										? "usersTable.disableUserPrompt"
										: "usersTable.enableUserPrompt",
									{ username: pendingConfirmAction.user.username },
								)}
							</Trans>
						</p>
					) : null
				}
				confirmLabel={t("confirm")}
				colorScheme={
					pendingConfirmAction?.type === "disable" ? "orange" : "primary"
				}
				loading={confirmActionBusy}
			/>

			<ConfirmDialog
				open={Boolean(bulk.pendingBulkConfirm)}
				onClose={() => {
					if (!bulk.bulkAction) bulk.setPendingBulkConfirm(null);
				}}
				onConfirm={bulk.executePendingBulkConfirm}
				title={
					bulk.pendingBulkConfirm === "disable"
						? t("usersTable.disableUser")
						: bulk.pendingBulkConfirm === "enable"
							? t("usersTable.enableUser")
							: t("usersTable.revokeSub")
				}
				description={
					bulk.pendingBulkConfirm === "disable"
						? t("usersTable.bulkDisablePrompt", {
								count: formatLocalizedNumber(
									bulk.bulkDisableTargets.length,
									locale,
									{ useGrouping: false },
								),
							})
						: bulk.pendingBulkConfirm === "enable"
							? t("usersTable.bulkEnablePrompt", {
									count: formatLocalizedNumber(
										bulk.bulkEnableTargets.length,
										locale,
										{ useGrouping: false },
									),
								})
							: t("usersTable.bulkRevokePrompt", {
									count: formatLocalizedNumber(selectedUsers.length, locale, {
										useGrouping: false,
									}),
								})
				}
				confirmLabel={t("confirm")}
				colorScheme={
					bulk.pendingBulkConfirm === "revoke" ? "orange" : "primary"
				}
				loading={Boolean(bulk.bulkAction)}
			/>
		</div>
	);
};
