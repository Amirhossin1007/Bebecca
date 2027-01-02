import { AppleEmojiText } from "components/common/AppleEmojiText";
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
import { Input } from "components/ui/input";
import { Skeleton } from "components/ui/skeleton";
import { toast } from "components/ui/sonner";
import { cn } from "lib/cn";
import {
	AlertCircle,
	Check,
	Copy,
	Globe,
	RefreshCw,
	Search,
	Server,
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
	onRetry?: () => void;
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
	onRetry,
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
		if (!ipDialog) setSearch("");
	}, [ipDialog]);

	useEffect(() => {
		if (!copiedAll) return undefined;
		const timer = window.setTimeout(() => setCopiedAll(false), 1600);
		return () => window.clearTimeout(timer);
	}, [copiedAll]);

	useEffect(() => {
		if (!copiedRowKey) return undefined;
		const timer = window.setTimeout(() => setCopiedRowKey(null), 1600);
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
	const allNodeCount = useMemo(() => {
		const nodes = new Set<string>();
		for (const record of allRecords) {
			const list = uniqueIPValues([
				...(record.node_names || []),
				record.node_name || `node-${record.node_id}`,
			]);
			nodes.add(list.join(" · ") || `node-${record.node_id}`);
		}
		return nodes.size;
	}, [allRecords]);

	const filteredRecords = useMemo(() => {
		const query = search.trim().toLowerCase();
		if (!query) return allRecords;
		return allRecords.filter((record) =>
			[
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
				.toLowerCase()
				.includes(query),
		);
	}, [allRecords, search]);

	const groupedByNode = useMemo<NodeIPGroup[]>(() => {
		const groups = new Map<string, NodeIPGroup>();
		for (const record of filteredRecords) {
			const nodes = uniqueIPValues([
				...(record.node_names || []),
				record.node_name || `node-${record.node_id}`,
			]);
			const label = nodes.join(" · ") || `node-${record.node_id}`;
			const existing = groups.get(label);
			if (existing) {
				existing.records.push(record);
			} else {
				groups.set(label, { key: label, label, records: [record] });
			}
		}
		return Array.from(groups.values());
	}, [filteredRecords]);

	const fmtCount = (n: number) =>
		formatLocalizedNumber(n, lang, { useGrouping: false });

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
				className="flex max-h-[88dvh] w-[calc(100vw-1.5rem)] flex-col gap-0 overflow-hidden rounded-[20px] border border-panel-border bg-panel-surface p-0 text-panel-text shadow-[0_24px_64px_-12px_rgba(0,0,0,0.48)] sm:w-full sm:max-w-[660px]"
			>
				<DialogHeader className="flex flex-row items-center justify-between gap-3 border-b border-panel-border px-5 py-3.5 text-start">
					<div className="flex min-w-0 items-center gap-2.5">
						<div className="flex size-9 shrink-0 items-center justify-center rounded-[11px] bg-panel-accent/12 text-panel-accent">
							<Globe aria-hidden="true" className="size-4" />
						</div>
						<div className="min-w-0">
							<div className="flex flex-wrap items-center gap-2">
								<DialogTitle className="truncate text-[15px] font-bold text-panel-text">
									{t("usersTable.ipsDialogTitle")}
								</DialogTitle>
								{!loading && !ipDialog?.error && allRecords.length > 0 ? (
									<div className="flex items-center gap-1.5">
										<span
											className={cn(
												"shrink-0 rounded-full bg-panel-accent/12 px-2 py-0.5 text-[11px] font-semibold text-panel-accent",
												countNumClass,
											)}
										>
											{t("usersTable.ipsCountBadge", {
												count: fmtCount(allRecords.length),
											})}
										</span>
										<span
											className={cn(
												"shrink-0 rounded-full bg-panel-elevated px-2 py-0.5 text-[11px] font-medium text-panel-text-muted",
												countNumClass,
											)}
										>
											{t("usersTable.nodesCountBadge", {
												count: fmtCount(allNodeCount),
											})}
										</span>
									</div>
								) : null}
							</div>
							{ipDialog?.username ? (
								<DialogDescription className="mt-0.5 truncate text-start text-xs text-panel-text-muted">
									<span
										dir="ltr"
										className="inline-block font-semibold text-panel-text [unicode-bidi:isolate]"
									>
										{ipDialog.username}
									</span>
								</DialogDescription>
							) : (
								<DialogDescription className="sr-only">
									{t("usersTable.ipsDialogTitle")}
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

				{!loading && !ipDialog?.error && allRecords.length > 0 ? (
					<div className="flex shrink-0 flex-wrap items-center gap-2 border-b border-panel-border/75 bg-panel-elevated/15 px-5 py-2.5 sm:flex-nowrap">
						<div className="relative min-w-0 flex-1 basis-full sm:basis-auto">
							<Search
								aria-hidden="true"
								className="pointer-events-none absolute start-3 top-1/2 size-3.5 -translate-y-1/2 text-panel-text-muted"
							/>
							<Input
								value={search}
								onChange={(event) => setSearch(event.target.value)}
								placeholder={t("search")}
								aria-label={t("search")}
								className="h-9 rounded-[11px] border-panel-border/85 bg-panel-surface ps-9 pe-9 text-xs max-md:h-11 max-md:text-base"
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
						<Button
							type="button"
							variant="outline"
							size="sm"
							onClick={() => {
								onCopyIPs();
								setCopiedAll(true);
							}}
							disabled={!allRecords.length}
							className={cn(
								"h-9 shrink-0 gap-1.5 rounded-[11px] px-3.5 text-xs font-semibold max-md:min-h-11 max-sm:w-full",
								copiedAll
									? "border-green-600/40 bg-green-600/12 text-green-700 dark:border-panel-success/40 dark:bg-panel-success/12 dark:text-panel-success"
									: "border-panel-border/85 bg-panel-surface text-panel-text min-[769px]:hover:border-panel-border-strong min-[769px]:hover:bg-panel-elevated",
							)}
						>
							{copiedAll ? (
								<Check aria-hidden="true" className="size-3.5" />
							) : (
								<Copy aria-hidden="true" className="size-3.5" />
							)}
							<span>{copiedAll ? t("copied") : t("usersTable.copyIps")}</span>
						</Button>
					</div>
				) : null}

				<div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 py-4">
					{loading ? (
						<div className="flex flex-col gap-3">
							{[0, 1].map((card) => (
								<div
									key={card}
									className="overflow-hidden rounded-[16px] border border-panel-border/75"
								>
									<Skeleton className="h-10 w-full rounded-none" />
									<div className="grid grid-cols-1 gap-2.5 p-3 sm:grid-cols-2">
										<Skeleton className="h-[74px] w-full rounded-[12px]" />
										<Skeleton className="h-[74px] w-full rounded-[12px]" />
									</div>
								</div>
							))}
						</div>
					) : ipDialog?.error ? (
						<div
							role="alert"
							className="flex flex-col items-center justify-center gap-3 rounded-[16px] border border-red-500/35 bg-red-500/[0.08] px-5 py-8 text-center"
						>
							<AlertCircle
								aria-hidden="true"
								className="size-6 text-red-700 dark:text-red-400"
							/>
							<p className="max-w-[380px] text-xs leading-relaxed text-red-700 dark:text-red-300">
								{ipDialog.error}
							</p>
							{onRetry ? (
								<Button
									type="button"
									variant="outline"
									size="sm"
									onClick={onRetry}
									className="h-8 gap-1.5 rounded-[10px] border-red-500/35 bg-panel-surface px-3.5 text-xs font-semibold text-red-700 dark:text-red-300 max-md:min-h-11"
								>
									<RefreshCw aria-hidden="true" className="size-3.5" />
									<span>{t("usersTable.retry")}</span>
								</Button>
							) : null}
						</div>
					) : allRecords.length === 0 ? (
						<div className="flex flex-col items-center justify-center gap-2 py-12 text-center">
							<Globe
								aria-hidden="true"
								className="size-7 text-panel-text-muted/70"
							/>
							<p className="text-sm font-medium text-panel-text-muted">
								{t("usersTable.ipsDialogEmpty")}
							</p>
						</div>
					) : groupedByNode.length === 0 ? (
						<div className="flex flex-col items-center justify-center gap-2.5 py-12 text-center">
							<Search
								aria-hidden="true"
								className="size-6 text-panel-text-muted/70"
							/>
							<p className="text-sm font-medium text-panel-text-muted">
								{t("noResults")}
							</p>
							<Button
								type="button"
								variant="outline"
								size="sm"
								onClick={() => setSearch("")}
								className="h-8 rounded-[10px] border-panel-border/85 px-3 text-xs max-md:min-h-11"
							>
								{t("clear")}
							</Button>
						</div>
					) : (
						<div className="flex flex-col gap-3.5">
							{groupedByNode.map((group) => (
								<section
									key={group.key}
									className="overflow-hidden rounded-[16px] border border-panel-border/85 bg-panel-elevated/15"
								>
									<header className="flex items-center justify-between gap-2 border-b border-panel-border/75 bg-panel-elevated/45 px-3.5 py-2.5">
										<div className="flex min-w-0 items-center gap-2">
											<Server
												aria-hidden="true"
												className="size-3.5 shrink-0 text-panel-accent"
											/>
											<span className="truncate text-xs font-semibold text-panel-text">
												<AppleEmojiText>{group.label}</AppleEmojiText>
											</span>
										</div>
										<span
											className={cn(
												"shrink-0 rounded-full bg-panel-surface px-2 py-0.5 text-[11px] font-semibold text-panel-text-secondary",
												countNumClass,
											)}
										>
											{fmtCount(group.records.length)}
										</span>
									</header>
									<div
										className={cn(
											"grid grid-cols-1 gap-2.5 p-3",
											group.records.length > 1 && "sm:grid-cols-2",
										)}
									>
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
											const connections = Math.max(record.connections || 1, 1);

											return (
												<div
													key={rowKey}
													className="flex min-w-0 flex-col gap-2 rounded-[12px] border border-panel-border/75 bg-panel-surface p-3 transition-[border-color] duration-150 min-[769px]:hover:border-panel-border-strong"
												>
													<div className="flex items-center justify-between gap-2">
														<span
															dir="ltr"
															className="min-w-0 truncate font-mono text-[13px] font-semibold text-panel-text rb-tabular tabular-nums [unicode-bidi:isolate]"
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
																	"size-7 shrink-0 rounded-[8px] max-md:size-11",
																	isRowCopied
																		? "bg-green-600/12 text-green-700 dark:bg-panel-success/12 dark:text-panel-success"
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

													{protocols.length > 0 || inbounds.length > 0 ? (
														<div className="flex flex-wrap items-center gap-1">
															{protocols.map((proto) => (
																<span
																	key={proto}
																	dir="ltr"
																	className="rounded-[6px] border border-panel-border/70 bg-panel-elevated/65 px-1.5 py-0.5 text-[10px] font-semibold uppercase leading-none text-panel-text-secondary [unicode-bidi:isolate]"
																>
																	{proto}
																</span>
															))}
															{inbounds.map((tag) => (
																<span
																	key={tag}
																	dir="ltr"
																	className="rounded-[6px] bg-panel-accent/10 px-1.5 py-0.5 text-[10px] font-medium leading-none text-panel-accent [unicode-bidi:isolate]"
																>
																	{tag}
																</span>
															))}
														</div>
													) : null}

													<div className="flex flex-wrap items-center justify-between gap-x-2.5 gap-y-1 border-t border-panel-border/50 pt-1.5 text-[11px] text-panel-text-muted">
														<div className="flex flex-wrap items-center gap-x-2 gap-y-0.5">
															<OperatorIdentity
																shortName={record.operator_short_name}
																owner={record.operator_owner}
															/>
															<span className={countNumClass}>
																{t("usersTable.ipConnections_other", {
																	count: fmtCount(connections),
																})}
															</span>
														</div>
														{record.last_seen_at ? (
															<span
																dir={isFa ? "rtl" : "ltr"}
																className={cn(
																	"shrink-0 [unicode-bidi:isolate]",
																	countNumClass,
																)}
															>
																{formatLocalizedDateTime(
																	record.last_seen_at,
																	lang,
																)}
															</span>
														) : null}
													</div>
												</div>
											);
										})}
									</div>
								</section>
							))}
						</div>
					)}
				</div>

				<DialogFooter className="flex-row items-center justify-end gap-2 border-t border-panel-border px-5 py-3">
					<Button
						type="button"
						onClick={onClose}
						variant="outline"
						size="sm"
						className="h-9 rounded-[12px] border-panel-border/85 bg-transparent px-4 text-xs font-semibold text-panel-text-secondary min-[769px]:hover:bg-panel-elevated min-[769px]:hover:text-panel-text max-md:min-h-11"
					>
						{t("close")}
					</Button>
				</DialogFooter>
			</DialogContent>
		</Dialog>
	);
};
