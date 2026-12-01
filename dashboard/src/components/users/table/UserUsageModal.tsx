import { AppleEmojiText } from "components/common/AppleEmojiText";
import { Button } from "components/ui/button";
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogFooter,
	DialogHeader,
	DialogTitle,
} from "components/ui/dialog";
import { UserStatusLabel } from "components/users/table/UserTableCells";
import { BarChart3, RefreshCw, X } from "lucide-react";
import type { FC } from "react";
import { useTranslation } from "react-i18next";
import type { UserListItem } from "types/User";
import { useUserUsageHistory } from "../dialog/useUserDialogUsage";
import { UserUsageTab } from "../dialog/UserUsageTab";

type UserUsageModalProps = {
	user: UserListItem | null;
	onClose: () => void;
};

export const UserUsageModal: FC<UserUsageModalProps> = ({ user, onClose }) => {
	const { t, i18n } = useTranslation();
	const isRTL = i18n.dir(i18n.language) === "rtl";
	const usage = useUserUsageHistory(user);

	return (
		<Dialog
			open={user !== null}
			onOpenChange={(open) => {
				if (!open) onClose();
			}}
		>
			<DialogContent
				dir={isRTL ? "rtl" : "ltr"}
				showCloseButton={false}
				className="flex max-h-[min(780px,calc(100dvh-2rem))] w-[calc(100vw-1.5rem)] flex-col gap-0 overflow-hidden rounded-[20px] border border-panel-border bg-panel-main p-0 text-panel-text shadow-[0_24px_64px_-12px_rgba(0,0,0,0.48)] sm:w-full sm:max-w-[660px]"
			>
				<DialogHeader className="flex flex-row items-center justify-between gap-3 border-b border-panel-border/65 bg-panel-surface px-4 py-3.5 text-start sm:px-5">
					<div className="flex min-w-0 items-center gap-2.5">
						<div className="flex size-9 shrink-0 items-center justify-center rounded-[11px] bg-panel-accent/12 text-panel-accent">
							<BarChart3 aria-hidden="true" className="size-4" />
						</div>
						<div className="min-w-0">
							<div className="flex flex-wrap items-center gap-2">
								<DialogTitle className="truncate text-[15px] font-bold tracking-[-0.01em] text-panel-text">
									{t("usersTable.usageHistory")}
								</DialogTitle>
								{user ? (
									<UserStatusLabel
										status={user.status}
										className="text-xs font-medium"
									/>
								) : null}
							</div>
							{user ? (
								<DialogDescription className="mt-0.5 truncate text-start text-xs text-panel-text-muted">
									<span
										dir="ltr"
										className="inline-block font-semibold text-panel-text [unicode-bidi:isolate]"
									>
										{user.username}
									</span>
									{user.service_name ? (
										<>
											{" · "}
											<AppleEmojiText>{user.service_name}</AppleEmojiText>
										</>
									) : null}
								</DialogDescription>
							) : (
								<DialogDescription className="sr-only">
									{t("usersTable.usageHistory")}
								</DialogDescription>
							)}
						</div>
					</div>
					<Button
						type="button"
						variant="ghost"
						size="icon-sm"
						onClick={onClose}
						aria-label={t("close")}
						className="size-8 shrink-0 rounded-[10px] text-panel-text-muted min-[769px]:hover:bg-panel-elevated min-[769px]:hover:text-panel-text max-md:size-11"
					>
						<X aria-hidden="true" className="size-4" />
					</Button>
				</DialogHeader>

				<div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-4 sm:px-5">
					<UserUsageTab
						user={user}
						usageFilter={usage.usageFilter}
						granularity={usage.granularity}
						chartType={usage.chartType}
						onChartTypeChange={usage.setChartType}
						usage={usage.usage}
						trendChart={usage.trendChart}
						timeseries={usage.timeseries}
						trendStats={usage.trendStats}
						usageNodes={usage.usageNodes}
						idleNodes={usage.idleNodes}
						resetLogs={usage.resetLogs}
						totalUsageBytes={usage.totalUsageBytes}
						loading={usage.usageLoading}
						onFilterChange={(filter, query) => {
							usage.setUsageFilter(filter);
							usage.fetchUsageWithFilter(query);
						}}
					/>
				</div>

				<DialogFooter className="flex-row items-center justify-between gap-2 border-t border-panel-border/65 bg-panel-surface px-4 py-3 sm:px-5">
					<Button
						type="button"
						variant="ghost"
						size="sm"
						disabled={usage.usageLoading || !user}
						onClick={usage.refreshUsage}
						className="h-9 gap-1.5 rounded-[12px] px-3 text-xs font-medium text-panel-text-secondary transition-[background-color,color,transform] duration-150 active:scale-[0.97] min-[769px]:hover:bg-panel-elevated min-[769px]:hover:text-panel-text max-md:min-h-11"
					>
						<RefreshCw
							aria-hidden="true"
							className={
								usage.usageLoading ? "size-3.5 animate-spin" : "size-3.5"
							}
						/>
						<span>{t("refresh")}</span>
					</Button>
					<Button
						type="button"
						variant="outline"
						size="sm"
						onClick={onClose}
						className="h-9 rounded-[12px] border-panel-border/85 bg-transparent px-4 text-xs font-semibold text-panel-text-secondary transition-[background-color,color,transform] duration-150 active:scale-[0.97] min-[769px]:hover:bg-panel-elevated min-[769px]:hover:text-panel-text max-md:min-h-11 sm:text-[13px]"
					>
						{t("close")}
					</Button>
				</DialogFooter>
			</DialogContent>
		</Dialog>
	);
};
