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
import { Input } from "components/ui/input";
import { Skeleton } from "components/ui/skeleton";
import { toast } from "components/ui/sonner";
import { cn } from "lib/cn";
import {
	Check,
	Clock,
	Copy,
	Globe,
	Link,
	Search,
	Server,
	Signal,
	X,
} from "lucide-react";
import { type FC, useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { copyTextToClipboard } from "utils/clipboard";
import {
	formatLocalizedDateTime,
	formatLocalizedNumber,
	isPersianLanguage,
} from "utils/userFormatting";
import {
	type UserIPDialogState,
	type UserIPRecord,
	uniqueIPValues,
} from "./userIPsUtils";

type UserIPsModalProps = {
	ipDialog: UserIPDialogState | null;
	loading: boolean;
	onClose: () => void;
	onCopyIPs: () => void;
};

type NodeIPGroup = {
	key: string;
	label: string;
	records: UserIPRecord[];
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
	const countNumClass = isFa
		? "[font-variant-numeric:normal] [font-feature-settings:normal]"
		: "rb-tabular tabular-nums";
	const [copiedAll, setCopiedAll] = useState(false);
	const [copiedRowKey, setCopiedRowKey] = useState<string | null>(null);
	const [search, setSearch] = useState("");

	useEffect(() => {
		if (!ipDialog) {
			setSearch("");
		}
	}, [ipDialog]);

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

	const allRecords = ipDialog?.records ?? [];
	const filteredRecords = useMemo(() => {
		const query = search.trim().toLowerCase();
		if (!query) return allRecords;
		return allRecords.filter((record) => {
			const hay = [
				record.ip,
				record.assigned_ip,
				...(record.assigned_ips ?? []),
				record.node_name,
				...(record.node_names ?? []),
				record.protocol,
				...(record.protocols ?? []),
				record.inbound_tag,
				...(record.inbound_tags ?? []),
				record.operator_short_name,
				record.operator_owner,
			]
				.filter(Boolean)
				.join(" ")
				.toLowerCase();
			return hay.includes(query);
		});
	}, [allRecords, search]);

	const groupedByNode = useMemo<NodeIPGroup[]>(() => {
		const groups = new Map<string, NodeIPGroup>();
		for (const record of filteredRecords) {
			const nodes = uniqueIPValues([
				...(record.node_names || []),
				record.node_name || `node-${record.node_id}`,
			]);
			const primaryNode = nodes.join(" · ") || `node-${record.node_id}`;
			const groupKey = primaryNode;
			const existing = groups.get(groupKey);
			if (existing) {
				existing.records.push(record);
			} else {
				groups.set(groupKey, {
					key: groupKey,
					label: primaryNode,
					records: [record],
				});
			}
		}
		return Array.from(groups.values());
	}, [filteredRecords]);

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
				className="flex max-h-[90dvh] w-[calc(100vw-1.5rem)] flex-col gap-0 overflow-hidden rounded-[20px] border border-panel-border bg-panel-surface p-0 text-panel-text shadow-[0_24px_64px_-12px_rgba(0,0,0,0.48)] sm:w-full sm:max-w-2xl"
			>
				<DialogHeader className="flex flex-row items-center justify-between gap-3 border-b border-panel-border/70 px-4 py-3.5 text-start sm:px-5">
					<div className="flex min-w-0 items-center gap-2.5">
						<div className="flex size-8 shrink-0 items-center justify-center rounded-[10px] bg-panel-accent/12 text-panel-accent">
							<Globe aria-hidden="true" className="size-4" />
						</div>
						<div className="min-w-0">
							<div className="flex flex-wrap items-baseline gap-2">
								<DialogTitle className="truncate text-[15px] font-bold text-panel-text">
									{t("usersTable.ipsDialogTitle")}
								</DialogTitle>
								{!loading && !ipDialog?.error && (
									<span
										className={cn(
											"shrink-0 rounded-full bg-panel-elevated px-2 py-0.5 text-[11px] font-medium text-panel-text-muted",
											countNumClass,
										)}
									>
										{t("usersTable.ipsDialogCount", {
											count: formatLocalizedNumber(allRecords.length, lang, {
												useGrouping: false,
											}),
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

				{!loading && !ipDialog?.error && allRecords.length > 0 ? (
					<div className="shrink-0 border-b border-panel-border/60 bg-panel-elevated/15 px-4 py-2.5 sm:px-5">
						<div className="relative">
							<Search
								aria-hidden="true"
								className="pointer-events-none absolute start-3 top-1/2 size-3.5 -translate-y-1/2 text-panel-text-muted"
							/>
							<Input
								value={search}
								onChange={(event) => setSearch(event.target.value)}
								placeholder={t("search")}
								aria-label={t("search")}
								className="h-9 rounded-[11px] border-panel-border/80 bg-panel-surface ps-9 pe-9 text-xs max-md:h-11 max-md:text-base"
							/>
							{search ? (
								<button
									type="button"
									onClick={() => setSearch("")}
									aria-label={t("clear")}
									className="absolute end-1.5 top-1/2 flex size-7 -translate-y-1/2 cursor-pointer items-center justify-center rounded-[8px] text-panel-text-muted min-[769px]:hover:bg-panel-elevated min-[769px]:hover:text-panel-text max-md:size-9"
								>
									<X aria-hidden="true" className="size-3.5" />
								</button>
							) : null}
						</div>
					</div>
				) : null}

				<div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-4 py-4 sm:px-5">
					{loading ? (
						<output
							aria-label={t("usersTable.ipsDialogLoading")}
							className="flex flex-col gap-3"
						>
							{[0, 1].map((slot) => (
								<div
									key={slot}
									className="overflow-hidden rounded-[16px] border border-panel-border/80 bg-panel-elevated/15"
								>
									<div className="flex items-center justify-between border-b border-panel-border/60 px-3.5 py-2.5">
										<Skeleton className="h-4 w-32 rounded-md" />
										<Skeleton className="h-4 w-16 rounded-md" />
									</div>
									<div className="flex flex-col gap-2 p-3">
										<Skeleton className="h-14 w-full rounded-[12px]" />
										<Skeleton className="h-14 w-full rounded-[12px]" />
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
					) : !allRecords.length ? (
						<div className="flex flex-col items-center justify-center gap-2 rounded-[16px] border border-panel-border/80 bg-panel-elevated/20 px-4 py-12 text-center">
							<Globe
								aria-hidden="true"
								className="size-5 text-panel-text-muted/70"
							/>
							<p className="text-sm text-panel-text-muted">
								{t("usersTable.ipsDialogEmpty")}
							</p>
						</div>
					) : groupedByNode.length === 0 ? (
						<div className="flex flex-col items-center justify-center gap-2 rounded-[16px] border border-panel-border/80 bg-panel-elevated/20 px-4 py-10 text-center">
							<Search
								aria-hidden="true"
								className="size-5 text-panel-text-muted/70"
							/>
							<p className="text-sm text-panel-text-muted">{t("noResults")}</p>
						</div>
					) : (
						<div className="flex flex-col gap-3">
							{groupedByNode.map((group) => (
								<section
									key={group.key}
									className="overflow-hidden rounded-[16px] border border-panel-border/80 bg-panel-elevated/15"
								>
									<header className="flex items-center justify-between gap-2 border-b border-panel-border/60 bg-panel-surface/80 px-3.5 py-2.5">
										<div className="flex min-w-0 items-center gap-2">
											<Server
												aria-hidden="true"
												className="size-3.5 shrink-0 text-panel-accent"
											/>
											<span className="truncate text-xs font-semibold text-panel-text sm:text-[13px]">
												<AppleEmojiText>{group.label}</AppleEmojiText>
											</span>
										</div>
										<span
											className={cn(
												"shrink-0 rounded-full bg-panel-elevated px-2 py-0.5 text-[11px] font-medium text-panel-text-muted",
												countNumClass,
											)}
										>
											{t("usersTable.ipsDialogCount", {
												count: formatLocalizedNumber(
													group.records.length,
													lang,
													{ useGrouping: false },
												),
											})}
										</span>
									</header>

									<div className="grid grid-cols-1 gap-2 p-2.5 sm:grid-cols-2">
										{group.records.map((record, index) => {
											const protocols = uniqueIPValues([
												...(record.protocols || []),
												record.protocol,
											]);
											const inbounds = uniqueIPValues([
												...(record.inbound_tags || []),
												record.inbound_tag,
											]);
											const ip = record.ip || record.assigned_ip || "-";
											const rowKey =
												ip === "-"
													? `${group.key}-${index}`
													: `${group.key}:${ip}`;
											const isRowCopied = copiedRowKey === rowKey;
											const assignedIPs = uniqueIPValues([
												...(record.assigned_ips || []),
												record.assigned_ip,
											]).filter((value) => value !== ip);
											const connections = Math.max(record.connections || 1, 1);

											return (
												<div
													key={rowKey}
													className="flex min-w-0 flex-col gap-2 rounded-[12px] border border-panel-border/70 bg-panel-surface p-3"
												>
													<div className="flex items-start justify-between gap-2">
														<div className="flex min-w-0 flex-1 flex-col gap-1">
															<div className="flex min-w-0 items-center gap-1.5">
																<span
																	dir="ltr"
																	className="min-w-0 truncate text-sm font-bold text-panel-text rb-tabular tabular-nums [unicode-bidi:isolate]"
																>
																	{ip}
																</span>
															</div>
															<OperatorIdentity
																shortName={record.operator_short_name}
																owner={record.operator_owner}
															/>
														</div>
														{ip !== "-" ? (
															<Button
																type="button"
																variant="ghost"
																size="icon-sm"
																aria-label={t("copy")}
																title={isRowCopied ? t("copied") : t("copy")}
																onClick={() => handleCopySingle(rowKey, ip)}
																className={cn(
																	"size-8 shrink-0 rounded-[9px] max-md:size-11",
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
																	<Copy
																		aria-hidden="true"
																		className="size-3.5"
																	/>
																)}
															</Button>
														) : null}
													</div>

													<div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-[11px] text-panel-text-muted">
														<span className="inline-flex items-center gap-1 text-panel-text-secondary">
															<Signal aria-hidden="true" className="size-3" />
															<span className={countNumClass}>
																{t("usersTable.ipConnections_other", {
																	count: formatLocalizedNumber(
																		connections,
																		lang,
																		{ useGrouping: false },
																	),
																})}
															</span>
														</span>
														{protocols.length > 0 ? (
															<span className="rounded-[6px] border border-panel-border/75 bg-panel-elevated/50 px-1.5 py-0.5 text-[10px] font-semibold uppercase leading-none text-panel-text-secondary">
																{protocols.join(", ")}
															</span>
														) : null}
														{inbounds.length > 0 ? (
															<span className="inline-flex min-w-0 items-center gap-1 truncate">
																<Link
																	aria-hidden="true"
																	className="size-3 shrink-0"
																/>
																<span className="truncate">
																	<AppleEmojiText>
																		{inbounds.join(", ")}
																	</AppleEmojiText>
																</span>
															</span>
														) : null}
													</div>

													{record.last_seen_at ? (
														<div className="flex items-center gap-1 border-t border-panel-border/50 pt-1.5 text-[11px] text-panel-text-muted">
															<Clock
																aria-hidden="true"
																className="size-3 shrink-0"
															/>
															<span
																dir={isFa ? "rtl" : "ltr"}
																className={cn(
																	"truncate [unicode-bidi:isolate]",
																	countNumClass,
																)}
															>
																{formatLocalizedDateTime(
																	record.last_seen_at,
																	lang,
																)}
															</span>
														</div>
													) : null}

													{assignedIPs.length > 0 ? (
														<p className="text-[11px] text-panel-text-secondary [overflow-wrap:anywhere]">
															{t("usersTable.assignedIp")}:{" "}
															<span
																dir="ltr"
																className="inline-block rb-tabular tabular-nums [unicode-bidi:isolate]"
															>
																{assignedIPs.join(", ")}
															</span>
														</p>
													) : null}
												</div>
											);
										})}
									</div>
								</section>
							))}
						</div>
					)}
				</div>

				<DialogFooter className="flex-row items-center justify-end gap-2 border-t border-panel-border/70 px-4 py-3.5 sm:px-5">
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
						disabled={loading || Boolean(ipDialog?.error) || !allRecords.length}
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
