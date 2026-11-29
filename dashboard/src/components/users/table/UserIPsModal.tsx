import { OperatorIdentity } from "components/OperatorIdentity";
import { Button } from "components/ui/button";
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogFooter,
	DialogHeader,
	DialogTitle,
} from "components/ui/dialog";
import { Spinner } from "components/ui/spinner";
import dayjs from "dayjs";
import { Check, Clock, Copy, Globe, Link, Server, Signal, X } from "lucide-react";
import { type FC, useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { type UserIPDialogState, uniqueIPValues } from "./userIPsUtils";

type UserIPsModalProps = {
	ipDialog: UserIPDialogState | null;
	loading: boolean;
	onClose: () => void;
	onCopyIPs: () => void;
};

export const UserIPsModal: FC<UserIPsModalProps> = ({
	ipDialog,
	loading,
	onClose,
	onCopyIPs,
}) => {
	const { t, i18n } = useTranslation();
	const isRTL = i18n.dir(i18n.language) === "rtl";
	const [copied, setCopied] = useState(false);

	useEffect(() => {
		if (!copied) return undefined;
		const timer = window.setTimeout(() => setCopied(false), 1800);
		return () => window.clearTimeout(timer);
	}, [copied]);

	return (
		<Dialog
			open={ipDialog !== null}
			onOpenChange={(open) => {
				if (!open) onClose();
			}}
		>
			<DialogContent
				dir={isRTL ? "rtl" : "ltr"}
				showCloseButton={false}
				className="flex max-h-[calc(100dvh-2rem)] w-[calc(100vw-1.5rem)] flex-col gap-0 overflow-hidden rounded-[20px] border border-panel-border bg-panel-surface p-0 text-panel-text shadow-[0_24px_64px_-12px_rgba(0,0,0,0.48)] sm:w-full sm:max-w-2xl"
			>
				<DialogHeader className="flex flex-row items-center justify-between gap-3 border-b border-panel-border/70 px-5 py-3.5 text-start">
					<div className="flex min-w-0 items-center gap-2.5">
						<div className="flex size-8 shrink-0 items-center justify-center rounded-[10px] bg-panel-accent/12 text-panel-accent">
							<Globe aria-hidden="true" className="size-4" />
						</div>
						<div className="min-w-0">
							<div className="flex items-baseline gap-2.5">
								<DialogTitle className="truncate text-[15px] font-bold tracking-[-0.01em] text-panel-text">
									{t("usersTable.ipsDialogTitle")}
								</DialogTitle>
								{!loading && !ipDialog?.error && (
									<span className="shrink-0 rb-tabular tabular-nums text-xs text-panel-text-muted">
										{t("usersTable.ipsDialogCount", {
											count: ipDialog?.records.length ?? 0,
										})}
									</span>
								)}
							</div>
							<DialogDescription className="truncate text-start text-xs text-panel-text-muted">
								{ipDialog?.username ? (
									<span
										dir="ltr"
										className="inline-block font-semibold text-panel-text [unicode-bidi:isolate]"
									>
										{ipDialog.username}
									</span>
								) : null}
								{ipDialog?.username ? " · " : null}
								<span>{t("usersTable.ipsDialogDescription")}</span>
							</DialogDescription>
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

				<div className="min-h-0 flex-1 overflow-y-auto px-5 py-4 pb-5">
					{loading ? (
						<div className="flex items-center justify-center gap-3 py-8">
							<Spinner className="text-panel-accent" />
							<p className="text-sm text-panel-text-muted">
								{t("usersTable.ipsDialogLoading")}
							</p>
						</div>
					) : ipDialog?.error ? (
						<div
							role="alert"
							className="rounded-xl border border-destructive/50 bg-destructive/10 px-3 py-2.5 text-sm text-destructive"
						>
							{ipDialog.error}
						</div>
					) : !ipDialog?.records.length ? (
						<div className="rounded-xl border border-panel-border px-4 py-8 text-center">
							<p className="text-sm text-panel-text-muted">
								{t("usersTable.ipsDialogEmpty")}
							</p>
						</div>
					) : (
						<div className="flex flex-col gap-3">
							{ipDialog.records.map((record, index) => {
								const nodes = uniqueIPValues([
									...(record.node_names || []),
									record.node_name || `node-${record.node_id}`,
								]);
								const protocols = uniqueIPValues([
									...(record.protocols || []),
									record.protocol,
								]);
								const inbounds = uniqueIPValues([
									...(record.inbound_tags || []),
									record.inbound_tag,
								]);
								const ip = record.ip || record.assigned_ip || "-";
								const metadata = [
									protocols.join(", "),
									inbounds.join(", "),
									nodes.join(", "),
								]
									.filter(Boolean)
									.join(" · ");
								const assignedIPs = uniqueIPValues([
									...(record.assigned_ips || []),
									record.assigned_ip,
								]).filter((value) => value !== ip);
								const connections = Math.max(record.connections || 1, 1);

								return (
									<article
										key={ip === "-" ? `${metadata}-${index}` : ip}
										className="rounded-xl border border-panel-border bg-panel-elevated/40 p-3"
									>
										<div className="flex flex-col items-stretch justify-between gap-3 sm:flex-row sm:items-start">
											<OperatorIdentity
												shortName={record.operator_short_name}
												owner={record.operator_owner}
											/>
											<div className="min-w-0 text-start sm:text-end">
												<p className="text-sm font-bold text-panel-text [overflow-wrap:anywhere]">
													<span
														dir="ltr"
														className="inline-block [unicode-bidi:isolate]"
													>
														{ip}
													</span>
												</p>
												<div className="mt-0.5 flex flex-row items-center justify-start gap-1 text-xs text-panel-text-secondary sm:justify-end">
													<Signal aria-hidden="true" className="size-3.5" />
													<p className="rb-tabular tabular-nums">
														{t("usersTable.ipConnections_other", {
															count: connections,
														})}
													</p>
												</div>
											</div>
										</div>

										<div className="mt-3 flex flex-row flex-wrap items-center gap-3 text-xs text-panel-text-muted">
											{protocols.length > 0 && (
												<div className="flex flex-row items-center gap-1">
													<Globe aria-hidden="true" className="size-3.5" />
													<p>{protocols.join(", ")}</p>
												</div>
											)}
											{inbounds.length > 0 && (
												<div className="flex flex-row items-center gap-1">
													<Link aria-hidden="true" className="size-3.5" />
													<p>{inbounds.join(", ")}</p>
												</div>
											)}
											{nodes.length > 0 && (
												<div className="flex flex-row items-center gap-1">
													<Server aria-hidden="true" className="size-3.5" />
													<p>{nodes.join(", ")}</p>
												</div>
											)}
											{record.last_seen_at && (
												<div className="flex flex-row items-center gap-1">
													<Clock aria-hidden="true" className="size-3.5" />
													<p
														dir="ltr"
														className="rb-tabular tabular-nums [unicode-bidi:isolate]"
													>
														{dayjs(record.last_seen_at).format(
															"YYYY-MM-DD HH:mm",
														)}
													</p>
												</div>
											)}
										</div>
										{assignedIPs.length > 0 && (
											<p className="mt-1 text-xs text-panel-text-secondary [overflow-wrap:anywhere]">
												{t("usersTable.assignedIp")}:{" "}
												<span
													dir="ltr"
													className="inline-block rb-tabular tabular-nums [unicode-bidi:isolate]"
												>
													{assignedIPs.join(", ")}
												</span>
											</p>
										)}
									</article>
								);
							})}
						</div>
					)}
				</div>

				<DialogFooter className="flex-row items-center justify-end gap-2 border-t border-panel-border/70 px-5 py-3.5">
					<Button
						type="button"
						onClick={onClose}
						variant="outline"
						size="sm"
						className="h-9 rounded-[12px] px-4 text-xs font-semibold max-md:min-h-11 sm:text-sm"
					>
						{t("close")}
					</Button>
					<Button
						type="button"
						onClick={() => {
							onCopyIPs();
							setCopied(true);
						}}
						disabled={
							loading || Boolean(ipDialog?.error) || !ipDialog?.records.length
						}
						size="sm"
						className="h-9 rounded-[12px] bg-panel-accent px-5 text-xs font-semibold text-white min-[769px]:hover:bg-panel-accent-hover max-md:min-h-11 sm:text-sm"
					>
						{copied ? (
							<Check aria-hidden="true" className="size-4" />
						) : (
							<Copy aria-hidden="true" className="size-4" />
						)}
						{copied ? t("copied") : t("usersTable.copyIps")}
					</Button>
				</DialogFooter>
			</DialogContent>
		</Dialog>
	);
};
