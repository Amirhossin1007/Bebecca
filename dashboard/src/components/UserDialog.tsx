import { DeleteConfirmDialog } from "components/dialogs/ConfirmDialog";
import { userEntityPage } from "components/entityPage/EntityOverviews";
import { Alert, AlertDescription } from "components/ui/alert";
import { Button } from "components/ui/button";
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogFooter,
	DialogHeader,
	DialogTitle,
} from "components/ui/dialog";
import {
	Check,
	Pencil,
	RotateCcw,
	Trash2,
	Unlink,
	UserPlus,
} from "lucide-react";
import type { FC } from "react";
import { useTranslation } from "react-i18next";
import { UserDetailsTab } from "./users/dialog/UserDetailsTab";
import type { UserDialogProps } from "./users/dialog/userDialog.types";
import { useUserDialogForm } from "./users/dialog/useUserDialogForm";

export type {
	FormType,
	UserDialogProps,
} from "./users/dialog/userDialog.types";

export const UserDialog: FC<UserDialogProps> = () => {
	const { t } = useTranslation();
	const dialog = useUserDialogForm();

	return (
		<Dialog
			section="users"
			page={
				dialog.editingUser && !dialog.isCreatingNewUser
					? userEntityPage(dialog.editingUser)
					: undefined
			}
			open={dialog.isOpen}
			onOpenChange={(open) => {
				if (!open && !dialog.loading) dialog.onClose();
			}}
		>
			<DialogContent
				dir={dialog.isRTL ? "rtl" : "ltr"}
				className="flex max-h-[90dvh] w-[calc(100%-1.5rem)] max-w-[600px] flex-col gap-0 overflow-hidden rounded-[20px] border border-panel-border bg-panel-surface p-0 text-panel-text shadow-[0_24px_64px_-12px_rgba(0,0,0,0.48)] sm:max-w-[600px]"
			>
				<form
					onSubmit={dialog.form.handleSubmit(dialog.submit)}
					className="flex min-h-0 flex-1 flex-col"
				>
					<DialogHeader className="shrink-0 flex-row items-center gap-3 border-b border-panel-border px-5 py-3.5 pe-12 text-start sm:text-start">
						<div className="flex size-8 shrink-0 items-center justify-center rounded-[10px] bg-panel-accent/12 text-panel-accent">
							{dialog.isEditing ? (
								<Pencil aria-hidden="true" className="size-4" />
							) : (
								<UserPlus aria-hidden="true" className="size-4" />
							)}
						</div>
						<div className="min-w-0 flex-1">
							<DialogTitle className="truncate text-start text-[15px] font-bold text-panel-text">
								{dialog.title}
							</DialogTitle>
							{dialog.isEditing &&
							dialog.hasPrivilegedRole &&
							dialog.editingUser?.admin_username ? (
								<DialogDescription className="truncate text-start text-xs text-panel-text-secondary">
									{t("userDialog.createdBy")}:{" "}
									<span
										dir="ltr"
										className="inline-block font-semibold text-panel-text [unicode-bidi:isolate]"
									>
										{dialog.editingUser.admin_username}
									</span>
								</DialogDescription>
							) : (
								<DialogDescription className="sr-only">
									{dialog.title}
								</DialogDescription>
							)}
						</div>
					</DialogHeader>

					<div
						ref={dialog.bodyRef}
						className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 py-4"
					>
						{dialog.limitReached ? (
							<Alert variant="destructive" className="mb-4">
								<AlertDescription>
									{dialog.usersLimit && dialog.usersLimit > 0
										? t("userDialog.limitReachedBody", {
												limit: dialog.usersLimit,
												active: dialog.activeUsersCount ?? dialog.usersLimit,
											})
										: t("userDialog.limitReachedContent")}
								</AlertDescription>
							</Alert>
						) : null}

						<UserDetailsTab
							form={dialog.form}
							isRTL={dialog.isRTL}
							isEditing={dialog.isEditing}
							disabled={dialog.disabled}
							serviceSelectionDisabled={dialog.serviceSelectionDisabled}
							statusNotice={dialog.statusNotice}
							isServiceManagedUser={dialog.isServiceManagedUser}
							editingServiceName={dialog.editingUser?.service_name}
							userManagementLocked={dialog.userManagementLocked}
							showServiceSelector={dialog.showServiceSelector}
							servicesLoading={dialog.servicesLoading}
							services={dialog.services}
							selectedServiceId={dialog.selectedServiceId}
							selectedService={dialog.selectedService}
							onSelectServiceId={dialog.setSelectedServiceId}
							usernameValue={dialog.usernameValue}
							randomUsernameLoading={dialog.randomUsernameLoading}
							onGenerateUsername={dialog.createRandomUsername}
							userStatus={dialog.userStatus}
							ipLimitEditable={dialog.ipLimitEditable}
							speedLimitEditable={dialog.speedLimitEditable}
							remainingDataInfo={dialog.remainingDataInfo}
							dataLimitSet={dialog.dataLimitSet}
							isOnHold={dialog.isOnHold}
							expireHelperText={dialog.expireHelperText}
							quickExpiryOptions={dialog.quickExpiryOptions}
							onToggleOnHold={dialog.toggleOnHold}
							canConfigurePeriodicUsageReset={
								dialog.canConfigurePeriodicUsageReset
							}
							hasExistingKey={dialog.hasExistingKey}
							canSetCustomKey={dialog.canSetCustomKey}
							manualKeyEntryEnabled={dialog.manualKeyEntryEnabled}
							autoRenewOpen={dialog.autoRenewOpen}
							onAutoRenewOpenChange={(open) => {
								dialog.setAutoRenewOpen(open);
								if (open) dialog.scrollBodyToEnd();
							}}
							autoRenewRules={dialog.autoRenewRules}
							ruleDraft={dialog.ruleDraft}
							setRuleDraft={dialog.setRuleDraft}
							onStartRuleDraft={dialog.startRuleDraft}
							onSaveRuleDraft={dialog.saveRuleDraft}
							onDeleteRule={dialog.deleteRule}
							otherInfoOpen={dialog.otherInfoOpen}
							onOtherInfoOpenChange={(open) => {
								dialog.setOtherInfoOpen(open);
								if (open) dialog.scrollBodyToEnd();
							}}
							knownUserTags={dialog.knownUserTags}
							error={dialog.error}
						/>
					</div>

					<DialogFooter className="shrink-0 flex-row flex-wrap items-center justify-between gap-2 border-t border-panel-border bg-panel-surface px-5 py-3 pb-[max(0.75rem,env(safe-area-inset-bottom,0px))]">
						<div className="flex flex-wrap items-center gap-1">
							{dialog.isEditing && dialog.canDeleteUsersVisible ? (
								<DeleteConfirmDialog
									description={t("deleteUser.prompt", {
										username: dialog.editingUser?.username ?? "",
									})}
									loading={dialog.deleteLoading}
									onConfirm={dialog.handleDeleteUser}
								>
									<Button
										type="button"
										variant="ghost"
										size="icon-sm"
										aria-label={t("delete")}
										disabled={dialog.disabled}
										className="size-9 rounded-[10px] text-red-600 dark:text-red-400 min-[769px]:hover:bg-red-500/14 min-[769px]:hover:text-red-500 dark:min-[769px]:hover:bg-red-400/22 dark:min-[769px]:hover:text-red-300 max-md:size-11"
									>
										<Trash2 aria-hidden="true" className="size-4" />
									</Button>
								</DeleteConfirmDialog>
							) : null}
							{dialog.isEditing && dialog.canResetUsageVisible ? (
								<Button
									type="button"
									variant="ghost"
									size="sm"
									disabled={dialog.disabled}
									onClick={dialog.handleResetUsage}
									className="h-9 rounded-[10px] px-2.5 text-xs font-medium text-panel-text-secondary min-[769px]:hover:bg-panel-elevated min-[769px]:hover:text-panel-text max-md:min-h-11"
								>
									<RotateCcw aria-hidden="true" className="size-3.5" />
									{t("userDialog.resetUsage")}
								</Button>
							) : null}
							{dialog.isEditing && dialog.canRevokeSubscriptionVisible ? (
								<Button
									type="button"
									variant="ghost"
									size="sm"
									disabled={dialog.disabled}
									onClick={dialog.handleRevokeSubscription}
									className="h-9 rounded-[10px] px-2.5 text-xs font-medium text-panel-text-secondary min-[769px]:hover:bg-panel-elevated min-[769px]:hover:text-panel-text max-md:min-h-11"
								>
									<Unlink aria-hidden="true" className="size-3.5" />
									{t("userDialog.revokeSubscription")}
								</Button>
							) : null}
						</div>

						<div className="ms-auto flex items-center gap-2">
							<Button
								type="button"
								variant="outline"
								size="sm"
								disabled={dialog.loading}
								onClick={dialog.onClose}
								className="h-9 rounded-[12px] border-panel-border/85 bg-transparent px-4 text-xs font-semibold text-panel-text-secondary dark:border-panel-border/85 dark:bg-transparent min-[769px]:hover:bg-panel-elevated min-[769px]:hover:text-panel-text dark:min-[769px]:hover:bg-panel-elevated dark:min-[769px]:hover:text-panel-text max-md:min-h-11 sm:text-[13px]"
							>
								{t("cancel")}
							</Button>
							<Button
								type="submit"
								size="sm"
								disabled={dialog.submitDisabled}
								loading={dialog.loading}
								className="h-9 rounded-[12px] bg-panel-accent px-4 text-xs font-semibold text-white min-[769px]:hover:bg-panel-accent-hover min-[769px]:hover:text-white max-md:min-h-11 sm:text-[13px]"
							>
								{dialog.submitStatus === "success" ? (
									<>
										<Check aria-hidden="true" className="size-3.5" />
										{t("userDialog.submitSuccess")}
									</>
								) : dialog.isEditing ? (
									t("userDialog.editUser")
								) : (
									t("createUser")
								)}
							</Button>
						</div>
					</DialogFooter>
				</form>
			</DialogContent>
		</Dialog>
	);
};
