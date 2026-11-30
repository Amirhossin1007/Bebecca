import { Button } from "components/ui/button";
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogFooter,
	DialogHeader,
	DialogTitle,
} from "components/ui/dialog";
import { toast } from "components/ui/sonner";
import { useDashboard } from "contexts/DashboardContext";
import { cn } from "lib/cn";
import { RefreshCw, Unlink, X } from "lucide-react";
import { type FC, useState } from "react";
import { Trans, useTranslation } from "react-i18next";

type UserActionDialogProps = {
	action: "reset" | "revoke";
};

export const UserActionDialog: FC<UserActionDialogProps> = ({ action }) => {
	const { t, i18n } = useTranslation();
	const isRTL = i18n.dir(i18n.language) === "rtl";
	const resetUsageUser = useDashboard((state) => state.resetUsageUser);
	const revokeSubscriptionUser = useDashboard(
		(state) => state.revokeSubscriptionUser,
	);
	const resetDataUsage = useDashboard((state) => state.resetDataUsage);
	const revokeSubscription = useDashboard((state) => state.revokeSubscription);

	const [loading, setLoading] = useState(false);
	const isRevoke = action === "revoke";
	const user = isRevoke ? revokeSubscriptionUser : resetUsageUser;

	const onClose = () => {
		useDashboard.setState(
			isRevoke ? { revokeSubscriptionUser: null } : { resetUsageUser: null },
		);
	};

	const onSubmit = () => {
		if (!user) return;
		setLoading(true);
		(isRevoke ? revokeSubscription(user) : resetDataUsage(user))
			.then(() => {
				toast.success(
					t(isRevoke ? "revokeUserSub.success" : "resetUserUsage.success", {
						username: user.username,
					}),
					{ duration: 3000 },
				);
			})
			.catch(() => {
				toast.error(
					t(isRevoke ? "revokeUserSub.error" : "resetUserUsage.error"),
					{ duration: 3000 },
				);
			})
			.finally(() => {
				setLoading(false);
			});
	};

	return (
		<Dialog
			open={Boolean(user)}
			onOpenChange={(open) => {
				if (!open && !loading) onClose();
			}}
		>
			<DialogContent
				dir={isRTL ? "rtl" : "ltr"}
				showCloseButton={false}
				onKeyDown={(event) => {
					if (event.key !== "Enter" || loading || !user) return;
					event.preventDefault();
					onSubmit();
				}}
				className="flex max-h-[calc(100dvh-2rem)] w-[calc(100vw-1.5rem)] max-w-[420px] flex-col gap-5 overflow-hidden rounded-[20px] border border-panel-border bg-panel-surface p-5 text-panel-text shadow-[0_24px_64px_-12px_rgba(0,0,0,0.48)] sm:w-full sm:max-w-[420px]"
			>
				<DialogHeader className="flex flex-row items-start gap-3 space-y-0 text-start sm:text-start">
					<div
						className={cn(
							"flex size-9 shrink-0 items-center justify-center rounded-[11px]",
							isRevoke
								? "bg-amber-500/12 text-amber-600 dark:bg-amber-400/16 dark:text-amber-400"
								: "bg-panel-accent/12 text-panel-accent",
						)}
					>
						{isRevoke ? (
							<Unlink aria-hidden="true" className="size-4" />
						) : (
							<RefreshCw aria-hidden="true" className="size-4" />
						)}
					</div>
					<div className="min-w-0 flex-1 pt-0.5 text-start">
						<DialogTitle className="truncate text-[15px] font-bold tracking-[-0.01em] text-panel-text">
							{t(isRevoke ? "revokeUserSub.title" : "resetUserUsage.title")}
						</DialogTitle>
						{user ? (
							<DialogDescription className="mt-1.5 text-start text-[13px] leading-relaxed text-panel-text-secondary">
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
										isRevoke
											? "revokeUserSub.prompt"
											: "resetUserUsage.prompt",
										{
											username: user.username,
										},
									)}
								</Trans>
							</DialogDescription>
						) : (
							<DialogDescription className="sr-only">
								{t("common.confirmAction")}
							</DialogDescription>
						)}
					</div>
					<Button
						type="button"
						variant="ghost"
						size="icon-sm"
						disabled={loading}
						onClick={onClose}
						aria-label={t("close")}
						className="size-8 shrink-0 rounded-[10px] text-panel-text-muted min-[769px]:hover:bg-panel-elevated min-[769px]:hover:text-panel-text max-md:size-11"
					>
						<X aria-hidden="true" className="size-4" />
					</Button>
				</DialogHeader>

				<DialogFooter className="flex flex-row items-center justify-end gap-2">
					<Button
						type="button"
						onClick={onClose}
						disabled={loading}
						variant="outline"
						size="sm"
						className="h-9 min-w-[82px] rounded-[12px] border-panel-border/85 bg-transparent px-4 text-xs font-semibold text-panel-text-secondary min-[769px]:hover:bg-panel-elevated min-[769px]:hover:text-panel-text max-md:min-h-11 sm:text-[13px]"
					>
						{t("cancel")}
					</Button>
					<Button
						type="button"
						onClick={onSubmit}
						size="sm"
						loading={loading}
						className="h-9 min-w-[88px] rounded-[12px] bg-panel-accent px-5 text-xs font-semibold text-white shadow-xs min-[769px]:hover:bg-panel-accent-hover min-[769px]:hover:text-white max-md:min-h-11 sm:text-[13px]"
					>
						{t(isRevoke ? "revoke" : "reset")}
					</Button>
				</DialogFooter>
			</DialogContent>
		</Dialog>
	);
};
