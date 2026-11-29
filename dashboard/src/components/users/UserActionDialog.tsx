import { Icon } from "components/Icon";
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
import { RefreshCw } from "lucide-react";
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
				className="mx-3 sm:max-w-md max-h-[calc(100dvh-2rem)] flex flex-col gap-0 overflow-hidden p-0 rounded-[20px]"
			>
				<DialogHeader className="px-5 pt-6 pb-2 text-start">
					<DialogTitle className="flex items-center gap-3">
						<Icon color="blue">
							<RefreshCw aria-hidden="true" className="size-5" />
						</Icon>
						<span className="text-lg font-semibold text-panel-text">
							{t(isRevoke ? "revokeUserSub.title" : "resetUserUsage.title")}
						</span>
					</DialogTitle>
					{user && (
						<DialogDescription className="pt-1 text-sm text-panel-text-secondary">
							<Trans components={{ b: <b /> }}>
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
					)}
				</DialogHeader>

				<DialogFooter className="flex flex-row gap-2 px-5 py-4">
					<Button
						onClick={onClose}
						disabled={loading}
						variant="outline"
						size="sm"
						className="flex-1 rounded-[12px] max-md:min-h-11"
					>
						{t("cancel")}
					</Button>
					<Button
						onClick={onSubmit}
						size="sm"
						loading={loading}
						className="flex-1 rounded-[12px] bg-panel-accent text-white shadow-xs min-[769px]:hover:bg-panel-accent-hover max-md:min-h-11"
					>
						{t(isRevoke ? "revoke" : "reset")}
					</Button>
				</DialogFooter>
			</DialogContent>
		</Dialog>
	);
};
