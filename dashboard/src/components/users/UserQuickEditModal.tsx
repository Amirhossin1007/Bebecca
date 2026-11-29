import { NumericInput } from "components/common/NumericInput";
import { DateTimePicker } from "components/DateTimePicker";
import { Button } from "components/ui/button";
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogFooter,
	DialogHeader,
	DialogTitle,
} from "components/ui/dialog";
import { Field, FieldLabel } from "components/ui/field";
import { toast } from "components/ui/sonner";
import { useDashboard } from "contexts/DashboardContext";
import dayjs from "dayjs";
import { CalendarDays, Database, X } from "lucide-react";
import { type FC, useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { fetch } from "service/http";
import { getApiErrorMessage } from "./apiError";

const BYTES_PER_GB = 1024 * 1024 * 1024;

export const UserQuickEditModal: FC = () => {
	const { t, i18n } = useTranslation();
	const isRTL = i18n.dir(i18n.language) === "rtl";

	const quickEditUser = useDashboard((state) => state.quickEditUser);
	const refetchUsers = useDashboard((state) => state.refetchUsers);
	const user = quickEditUser?.user ?? null;
	const field = quickEditUser?.field ?? null;

	const [loading, setLoading] = useState(false);
	const [limitGb, setLimitGb] = useState("");
	const [expireDate, setExpireDate] = useState<Date | null>(null);

	useEffect(() => {
		if (!quickEditUser) return;
		if (quickEditUser.field === "data_limit") {
			const bytes = quickEditUser.user.data_limit ?? 0;
			setLimitGb(bytes ? String(+(bytes / BYTES_PER_GB).toFixed(2)) : "");
		} else {
			const expire = quickEditUser.user.expire;
			setExpireDate(expire ? dayjs.unix(expire).toDate() : null);
		}
	}, [quickEditUser]);

	const onClose = () => {
		if (loading) return;
		useDashboard.setState({ quickEditUser: null });
	};

	const save = async () => {
		if (!user || !field) return;
		const body =
			field === "data_limit"
				? {
						data_limit: Math.max(0, Math.round(Number(limitGb) * BYTES_PER_GB)),
					}
				: { expire: expireDate ? dayjs(expireDate).unix() : null };

		setLoading(true);
		try {
			await fetch(`/v2/users/${encodeURIComponent(user.username)}`, {
				method: "PUT",
				body,
			});
			toast.success(
				field === "data_limit"
					? t("usersTable.setDataLimitSuccess")
					: t("usersTable.setExpirySuccess"),
				{ duration: 2500 },
			);
			refetchUsers(true);
			useDashboard.setState({ quickEditUser: null });
		} catch (error) {
			toast.error(getApiErrorMessage(error, t("error")), {
				duration: 3000,
			});
		} finally {
			setLoading(false);
		}
	};

	const isDataLimit = field === "data_limit";

	return (
		<Dialog
			open={Boolean(quickEditUser)}
			onOpenChange={(open) => {
				if (!open) onClose();
			}}
		>
			<DialogContent
				dir={isRTL ? "rtl" : "ltr"}
				showCloseButton={false}
				className="flex max-h-[calc(100dvh-2rem)] w-[calc(100vw-1.5rem)] max-w-[440px] flex-col gap-0 overflow-hidden rounded-[20px] border border-panel-border bg-panel-surface p-0 text-panel-text shadow-[0_24px_64px_-12px_rgba(0,0,0,0.48)] sm:w-full sm:max-w-[440px]"
			>
				<DialogHeader className="flex flex-row items-center justify-between gap-3 border-b border-panel-border/70 px-5 py-3.5 text-start">
					<div className="flex min-w-0 items-center gap-2.5">
						<div className="flex size-8 shrink-0 items-center justify-center rounded-[10px] bg-panel-accent/12 text-panel-accent">
							{isDataLimit ? (
								<Database aria-hidden="true" className="size-4" />
							) : (
								<CalendarDays aria-hidden="true" className="size-4" />
							)}
						</div>
						<div className="min-w-0">
							<DialogTitle className="truncate text-[15px] font-bold tracking-[-0.01em] text-panel-text">
								{isDataLimit
									? t("usersTable.setDataLimit")
									: t("usersTable.setExpiry")}
							</DialogTitle>
							{user && (
								<DialogDescription className="truncate text-start text-xs text-panel-text-muted">
									<span dir="ltr" className="inline-block [unicode-bidi:isolate]">
										{user.username}
									</span>
								</DialogDescription>
							)}
						</div>
					</div>
					<Button
						type="button"
						variant="ghost"
						size="icon-sm"
						disabled={loading}
						onClick={onClose}
						aria-label={t("close")}
						className="size-8 shrink-0 rounded-[10px] text-panel-text-muted min-[769px]:hover:bg-panel-elevated min-[769px]:hover:text-panel-text max-md:size-10"
					>
						<X aria-hidden="true" className="size-4" />
					</Button>
				</DialogHeader>

				<div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto px-5 py-4">
					{isDataLimit ? (
						<Field>
							<FieldLabel>{t("userDialog.dataLimit")}</FieldLabel>
							<div className="relative flex w-full items-stretch">
								<NumericInput
									min={0}
									step={1}
									value={limitGb}
									onChange={(valueAsString) => setLimitGb(valueAsString)}
									className="rounded-e-none rb-tabular tabular-nums"
								/>
								<div className="flex items-center rounded-e-md border border-s-0 border-panel-border bg-panel-elevated px-3 text-sm font-medium text-panel-text-secondary">
									GB
								</div>
							</div>
							<p className="mt-1 text-xs text-panel-text-muted">
								{t("usersTable.unlimitedHint")}
							</p>
						</Field>
					) : (
						<Field>
							<FieldLabel>{t("usersTable.expire")}</FieldLabel>
							<DateTimePicker
								value={expireDate}
								onChange={setExpireDate}
								minDate={new Date()}
								placeholder={t("usersTable.setExpiry")}
							/>
							<p className="mt-1 text-xs text-panel-text-muted">
								{t("usersTable.expiryClearHint")}
							</p>
						</Field>
					)}
				</div>

				<DialogFooter className="flex flex-row items-center justify-end gap-2 border-t border-panel-border/70 px-5 py-3.5">
					<Button
						type="button"
						onClick={onClose}
						disabled={loading}
						variant="outline"
						size="sm"
						className="h-9 min-w-[82px] rounded-[12px] px-4 text-xs font-semibold max-md:min-h-11 sm:text-sm"
					>
						{t("cancel")}
					</Button>
					<Button
						type="button"
						onClick={save}
						size="sm"
						loading={loading}
						className="h-9 min-w-[86px] rounded-[12px] bg-panel-accent px-5 text-xs font-semibold text-white shadow-xs min-[769px]:hover:bg-panel-accent-hover max-md:min-h-11 sm:text-sm"
					>
						{t("save")}
					</Button>
				</DialogFooter>
			</DialogContent>
		</Dialog>
	);
};
