import { OperatorIdentity } from "components/OperatorIdentity";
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
import { Skeleton } from "components/ui/skeleton";
import { toast } from "components/ui/sonner";
import { cn } from "lib/cn";
import {
	Check,
	Clock,
	Copy,
	Globe,
	Link,
	Server,
	Signal,
	X,
} from "lucide-react";
import { type FC, useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import { copyTextToClipboard } from "utils/clipboard";
import {
	formatLocalizedDateTime,
	formatLocalizedNumber,
	isPersianLanguage,
} from "utils/userFormatting";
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
	const lang = i18n.resolvedLanguage || i18n.language || "en";
	const isFa = isPersianLanguage(lang);
	const isRTL = i18n.dir(i18n.language) === "rtl";
	const [copiedAll, setCopiedAll] = useState(false);
	const [copiedRowKey, setCopiedRowKey] = useState<string | null>(null);

	useEffect(() => {
		if (!copiedAll) return undefined;
		const timer = window.setTimeout(() => setCopiedAll(false), 1800);
		return () => window.clearTimeout(timer);
	}, [copiedAll]);

	useEffect(() => {
		if (!copiedRowKey) return undefined;
		const timer = window.setTimeout(() => setCopiedRowKey(null), 1800);
		return () => window.clearTimeout(timer);
	}, [copiedRowKey]);

	const handleCopySingle = (key: string, ip: string) => {
		if (!ip || ip === "-") return;
		void copyTextToClipboard(ip)
			.then(() => {
				setCopiedRowKey(key);
				toast.success(t("copied"), { duration: 1500 });
			})
			.catch(() => toast.error(t("usersTable.copyFailed"), { duration: 1800 }));
	};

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
								<DialogTitle className="truncate text-[15px] font-bold text-panel-text">
									{t("usersTable.ipsDialogTitle")}
								</DialogTitle>
								{!loading && !ipDialog?.error && (
									<span
										className={cn(
											"shrink-0 text-xs text-panel-text-muted",
											isFa
												? "[font-variant-numeric:normal] [font-feature-settings:normal]"
												: "rb-tabular tabular-nums",
										)}
									>
										{t("usersTable.ipsDialogCount", {
											count: formatLocalizedNumber(
												ipDialog?.records.length ?? 0,
												lang,
												{ useGrouping: false },
											),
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

				<div className="min-h-0 flex-1 overflow-y-auto px-5 py-4">
					{loading ? (
						<output
							aria-label={t("usersTable.ipsDialogLoading")}
							className="block divide-y divide-panel-border/60 rounded-[14px] border border-panel-border/80 bg-panel-elevated/25"
						>
							{[0, 1, 2].map((slot) => (
								<div key={slot} className="flex flex-col gap-2.5 p-3.5">
									<div className="flex items-center justify-between gap-3">
										<Skeleton className="h-4 w-32 rounded-md" />
										<Skeleton className="h-4 w-28 rounded-md" />
									</div>
									<div className="flex items-center gap-3">
										<Skeleton className="h-3 w-20 rounded-md" />
										<Skeleton className="h-3 w-24 rounded-md" />
										<Skeleton className="h-3 w-24 rounded-md" />
									</div>
								</div>
							))}
						</output>
					) : ipDialog?.error ? (
						<div
							role="alert"
							className="rounded-[14px] border border-red-500/35 bg-red-500/10 px-3.5 py-3 text-sm text-red-700 dark:text-red-300"
						>
							{ipDialog.error}
						</div>
					) : !ipDialog?.records.length ? (
						<div className="flex flex-col items-center justify-center gap-2 rounded-[14px] border border-panel-border/80 bg-panel-elevated/25 px-4 py-10 text-center">
							<Globe
								aria-hidden="true"
								className="size-5 text-panel-text-muted/70"
							/>
							<p className="text-sm text-panel-text-muted">
								{t("usersTable.ipsDialogEmpty")}
							</p>
						</div>
					) : (
						<div className="divide-y divide-panel-border/60 rounded-[14px] border border-panel-border/80 bg-panel-elevated/25">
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
								const rowKey = ip === "-" ? `${metadata}-${index}` : ip;
								const isRowCopied = copiedRowKey === rowKey;
								const assignedIPs = uniqueIPValues([
									...(record.assigned_ips || []),
									record.assigned_ip,
								]).filter((value) => value !== ip);
								const connections = Math.max(record.connections || 1, 1);

								return (
									<div key={rowKey} className="px-3.5 py-3">
										<div className="flex flex-col items-stretch justify-between gap-2.5 sm:flex-row sm:items-start">
											<OperatorIdentity
												shortName={record.operator_short_name}
												owner={record.operator_owner}
											/>
											<div className="flex items-start justify-between gap-2 sm:flex-col sm:items-end">
												<div className="flex items-center gap-1.5">
													<span
														dir="ltr"
														className="inline-block text-sm font-bold text-panel-text rb-tabular tabular-nums [overflow-wrap:anywhere] [unicode-bidi:isolate]"
													>
														{ip}
													</span>
													{ip !== "-" ? (
														<Button
															type="button"
															variant="ghost"
															size="icon-sm"
															aria-label={t("copy")}
															onClick={() => handleCopySingle(rowKey, ip)}
															className={cn(
																"size-7 shrink-0 rounded-[8px] max-md:size-9",
																isRowCopied
																	? "bg-green-600/12 text-green-700 dark:bg-panel-success/12 dark:text-panel-success min-[769px]:hover:bg-green-600/18 min-[769px]:hover:text-green-700 dark:min-[769px]:hover:bg-panel-success/18 dark:min-[769px]:hover:text-panel-success"
																	: "text-panel-text-muted min-[769px]:hover:bg-panel-elevated min-[769px]:hover:text-panel-text",
															)}
														>
															{isRowCopied ? (
																<Check
																	aria-hidden="true"
																	className="size-3.5"
																/>
															) : (
																<Copy aria-hidden="true" className="size-3.5" />
															)}
														</Button>
													) : null}
												</div>
												<div className="flex items-center gap-1 text-xs text-panel-text-secondary">
													<Signal aria-hidden="true" className="size-3.5" />
													<span
														className={
															isFa
																? "[font-variant-numeric:normal] [font-feature-settings:normal]"
																: "rb-tabular tabular-nums"
														}
													>
														{t("usersTable.ipConnections_other", {
															count: formatLocalizedNumber(connections, lang, {
																useGrouping: false,
															}),
														})}
													</span>
												</div>
											</div>
										</div>

										<div className="mt-2.5 flex flex-row flex-wrap items-center gap-x-3.5 gap-y-1.5 text-xs text-panel-text-muted">
											{protocols.length > 0 && (
												<div className="flex items-center gap-1">
													<Globe
														aria-hidden="true"
														className="size-3.5 shrink-0"
													/>
													<span className="uppercase">
														{protocols.join(", ")}
													</span>
												</div>
											)}
											{inbounds.length > 0 && (
												<div className="flex items-center gap-1">
													<Link
														aria-hidden="true"
														className="size-3.5 shrink-0"
													/>
													<AppleEmojiText>{inbounds.join(", ")}</AppleEmojiText>
												</div>
											)}
											{nodes.length > 0 && (
												<div className="flex items-center gap-1">
													<Server
														aria-hidden="true"
														className="size-3.5 shrink-0"
													/>
													<AppleEmojiText>{nodes.join(", ")}</AppleEmojiText>
												</div>
											)}
											{record.last_seen_at && (
												<div className="flex items-center gap-1">
													<Clock
														aria-hidden="true"
														className="size-3.5 shrink-0"
													/>
													<span
														dir={isFa ? "rtl" : "ltr"}
														className={cn(
															"[unicode-bidi:isolate]",
															isFa
																? "[font-variant-numeric:normal] [font-feature-settings:normal]"
																: "rb-tabular tabular-nums",
														)}
													>
														{formatLocalizedDateTime(record.last_seen_at, lang)}
													</span>
												</div>
											)}
										</div>
										{assignedIPs.length > 0 && (
											<p className="mt-1.5 text-xs text-panel-text-secondary [overflow-wrap:anywhere]">
												{t("usersTable.assignedIp")}:{" "}
												<span
													dir="ltr"
													className="inline-block rb-tabular tabular-nums [unicode-bidi:isolate]"
												>
													{assignedIPs.join(", ")}
												</span>
											</p>
										)}
									</div>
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
						className="h-9 rounded-[12px] border-panel-border/85 bg-transparent px-4 text-xs font-semibold text-panel-text-secondary min-[769px]:hover:bg-panel-elevated min-[769px]:hover:text-panel-text max-md:min-h-11 sm:text-[13px]"
					>
						{t("close")}
					</Button>
					<Button
						type="button"
						onClick={() => {
							onCopyIPs();
							setCopiedAll(true);
						}}
						disabled={
							loading || Boolean(ipDialog?.error) || !ipDialog?.records.length
						}
						size="sm"
						className="h-9 rounded-[12px] bg-panel-accent px-5 text-xs font-semibold text-white min-[769px]:hover:bg-panel-accent-hover min-[769px]:hover:text-white max-md:min-h-11 sm:text-[13px]"
					>
						{copiedAll ? (
							<Check aria-hidden="true" className="size-3.5" />
						) : (
							<Copy aria-hidden="true" className="size-3.5" />
						)}
						{copiedAll ? t("copied") : t("usersTable.copyIps")}
					</Button>
				</DialogFooter>
			</DialogContent>
		</Dialog>
	);
};
