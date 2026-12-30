import { AppleEmojiText } from "components/common/AppleEmojiText";
import { Button } from "components/ui/button";
import { toast } from "components/ui/sonner";
import { cn } from "lib/cn";
import {
	Check,
	Copy,
	Download,
	LoaderCircle,
	QrCode,
	Shield,
	Wifi,
} from "lucide-react";
import { QRCodeCanvas } from "qrcode.react";
import { type FC, useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import {
	type AdminL2TPInfo,
	type AdminOVProfile,
	type AdminPPTPInfo,
	type AdminRemoteAccessInfo,
	type AdminSubscriptionInfo,
	type AdminWGProfile,
	downloadTextFile,
	fetchAdminSubscriptionFormat,
	type SubscriptionFormatId,
} from "service/userSubscription";
import { copyTextToClipboard } from "utils/clipboard";
import { getConfigLabelFromLink } from "utils/configLabel";
import { wireguardLinkToConfig } from "utils/wireguardQr";

const FORMAT_LABELS: ReadonlyArray<{
	id: SubscriptionFormatId;
	labelKey: string;
	fallback: string;
}> = [
	{ id: "links", labelKey: "qrHub.format.links", fallback: "URIs" },
	{ id: "links-base64", labelKey: "qrHub.format.base64", fallback: "Base64" },
	{ id: "xray-json", labelKey: "qrHub.format.xrayJson", fallback: "Xray JSON" },
	{ id: "sing-box", labelKey: "qrHub.format.singBox", fallback: "Sing-box" },
	{
		id: "clash-meta",
		labelKey: "qrHub.format.clashMeta",
		fallback: "Clash Meta",
	},
	{ id: "clash", labelKey: "qrHub.format.clash", fallback: "Clash" },
	{ id: "outline", labelKey: "qrHub.format.outline", fallback: "Outline" },
	{ id: "happ", labelKey: "qrHub.format.happ", fallback: "Happ" },
	{ id: "incy", labelKey: "qrHub.format.incy", fallback: "Incy" },
	{
		id: "shadowrocket",
		labelKey: "qrHub.format.shadowrocket",
		fallback: "Shadowrocket",
	},
];

const parseProtocolAndEndpoint = (link: string) => {
	const schemeEnd = link.indexOf("://");
	const rawProto =
		schemeEnd > 0 ? link.slice(0, schemeEnd).toLowerCase() : "cfg";
	const protocol = rawProto === "ss" ? "SS" : rawProto.toUpperCase();
	let endpoint = "";
	try {
		if (rawProto === "vmess") {
			const encoded = link.slice(schemeEnd + 3).split("#")[0];
			const decoded = JSON.parse(atob(encoded)) as {
				add?: string;
				port?: string | number;
			};
			if (decoded.add) {
				endpoint = decoded.port
					? `${decoded.add}:${decoded.port}`
					: decoded.add;
			}
		} else {
			const parsed = new URL(link);
			if (parsed.hostname) {
				endpoint = parsed.port
					? `${parsed.hostname}:${parsed.port}`
					: parsed.hostname;
			}
		}
	} catch {}
	return { protocol, endpoint };
};

const encodeBase64Safe = (value: string) => {
	try {
		const bytes = new TextEncoder().encode(value);
		let binary = "";
		for (const byte of bytes) {
			binary += String.fromCharCode(byte);
		}
		return btoa(binary);
	} catch {
		return "";
	}
};

type ConfigsHubTabProps = {
	username: string | null;
	fallbackLinks: string[];
	availableFormats: SubscriptionFormatId[] | null;
	qrSize: number;
};

export const ConfigsHubTab: FC<ConfigsHubTabProps> = ({
	username,
	fallbackLinks,
	availableFormats,
	qrSize,
}) => {
	const { t } = useTranslation();
	const formatList = availableFormats
		? FORMAT_LABELS.filter((item) => availableFormats.includes(item.id))
		: FORMAT_LABELS.slice(0, 1);

	const [selectedFormat, setSelectedFormat] = useState<SubscriptionFormatId>(
		() => formatList[0]?.id ?? "links",
	);
	const [formatText, setFormatText] = useState("");
	const [formatMeta, setFormatMeta] = useState<{
		filename: string;
		contentType: string;
	} | null>(null);
	const [loadingFormat, setLoadingFormat] = useState(false);
	const [formatError, setFormatError] = useState<string | null>(null);
	const [copiedKey, setCopiedKey] = useState<string | null>(null);
	const [expandedQrIndex, setExpandedQrIndex] = useState<number | null>(null);
	const [wgQrMode, setWgQrMode] = useState<"config" | "uri">("config");

	useEffect(() => {
		if (!copiedKey) return undefined;
		const timer = window.setTimeout(() => setCopiedKey(null), 1500);
		return () => window.clearTimeout(timer);
	}, [copiedKey]);

	useEffect(() => {
		if (
			formatList.length > 0 &&
			!formatList.some((item) => item.id === selectedFormat)
		) {
			setSelectedFormat(formatList[0].id);
		}
	}, [formatList, selectedFormat]);

	useEffect(() => {
		setExpandedQrIndex(null);
		setFormatError(null);
		if (selectedFormat === "links") {
			setFormatText(fallbackLinks.join("\n"));
			setFormatMeta({
				filename: `${username || "user"}-links.txt`,
				contentType: "text/plain; charset=utf-8",
			});
			setLoadingFormat(false);
			return undefined;
		}
		if (!username) {
			setFormatText("");
			setFormatMeta(null);
			setLoadingFormat(false);
			return undefined;
		}
		const controller = new AbortController();
		setLoadingFormat(true);
		fetchAdminSubscriptionFormat(username, selectedFormat, {
			signal: controller.signal,
		})
			.then((res) => {
				setFormatText(res.text);
				setFormatMeta({ filename: res.filename, contentType: res.contentType });
			})
			.catch((err: unknown) => {
				if (controller.signal.aborted) return;
				setFormatText("");
				setFormatMeta(null);
				setFormatError(err instanceof Error ? err.message : t("error"));
			})
			.finally(() => {
				if (!controller.signal.aborted) setLoadingFormat(false);
			});
		return () => controller.abort();
	}, [fallbackLinks, selectedFormat, t, username]);

	const copyValue = (key: string, value: string, message?: string) => {
		if (!value) return;
		void copyTextToClipboard(value)
			.then(() => {
				setCopiedKey(key);
				toast.success(message ?? t("copied"), { duration: 1600 });
			})
			.catch(() => toast.error(t("usersTable.copyFailed"), { duration: 1800 }));
	};

	const activeLinks = selectedFormat === "links" ? fallbackLinks : [];

	return (
		<div className="flex flex-col gap-3">
			{formatList.length > 1 ? (
				<div className="flex flex-wrap gap-1.5">
					{formatList.map((item) => {
						const active = item.id === selectedFormat;
						return (
							<button
								key={item.id}
								type="button"
								onClick={() => setSelectedFormat(item.id)}
								className={cn(
									"inline-flex h-8 cursor-pointer items-center rounded-[10px] border px-2.5 text-xs font-medium transition-[background-color,border-color,color] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] max-md:min-h-11 max-md:px-3",
									active
										? "border-panel-accent bg-panel-accent text-white"
										: "border-panel-border/80 bg-panel-surface text-panel-text-secondary min-[769px]:hover:border-panel-border-strong min-[769px]:hover:bg-panel-elevated min-[769px]:hover:text-panel-text",
								)}
							>
								<span dir="ltr" className="[unicode-bidi:isolate]">
									{t(item.labelKey, item.fallback)}
								</span>
							</button>
						);
					})}
				</div>
			) : null}

			<div className="flex flex-wrap items-center justify-end gap-2">
				<Button
					type="button"
					variant="outline"
					size="sm"
					disabled={loadingFormat || !formatText.trim()}
					onClick={() =>
						copyValue(
							"format-all",
							formatText,
							selectedFormat === "links"
								? t("usersTable.configsCopied")
								: t("copied"),
						)
					}
					className={cn(
						"h-8 gap-1.5 rounded-[10px] px-3 text-xs font-medium shadow-none max-md:min-h-11",
						copiedKey === "format-all"
							? "border-green-600/40 bg-green-600/12 text-green-700 dark:border-panel-success/40 dark:bg-panel-success/12 dark:text-panel-success"
							: "border-panel-border/80 bg-panel-surface text-panel-text-secondary min-[769px]:hover:bg-panel-elevated min-[769px]:hover:text-panel-text",
					)}
				>
					{copiedKey === "format-all" ? (
						<Check aria-hidden="true" className="size-3.5" />
					) : (
						<Copy aria-hidden="true" className="size-3.5" />
					)}
					<span>
						{copiedKey === "format-all"
							? t("copied")
							: t("userDialog.links.copyAllConfigs")}
					</span>
				</Button>
				<Button
					type="button"
					variant="outline"
					size="sm"
					disabled={loadingFormat || !formatText.trim()}
					onClick={() =>
						downloadTextFile(
							formatText,
							formatMeta?.filename ??
								`${username || "user"}-${selectedFormat}.txt`,
							formatMeta?.contentType,
						)
					}
					className="h-8 gap-1.5 rounded-[10px] border-panel-border/80 bg-panel-surface px-3 text-xs font-medium text-panel-text-secondary shadow-none min-[769px]:hover:bg-panel-elevated min-[769px]:hover:text-panel-text max-md:min-h-11"
				>
					<Download aria-hidden="true" className="size-3.5" />
					<span>{t("download")}</span>
				</Button>
			</div>

			{loadingFormat ? (
				<div className="flex items-center justify-center gap-2 rounded-[14px] border border-panel-border/75 bg-panel-elevated/20 py-10 text-xs text-panel-text-muted">
					<LoaderCircle aria-hidden="true" className="size-4 animate-spin" />
					<span>{t("loading")}</span>
				</div>
			) : formatError ? (
				<div
					role="alert"
					className="rounded-[14px] border border-red-600/35 bg-red-600/[0.08] px-3.5 py-3 text-xs text-red-700 dark:border-panel-danger/35 dark:text-red-300"
				>
					{formatError}
				</div>
			) : selectedFormat === "links" ? (
				activeLinks.length === 0 ? (
					<div className="rounded-[14px] border border-panel-border/75 bg-panel-elevated/20 px-4 py-8 text-center text-sm text-panel-text-muted">
						{t("userDialog.links.noConfigs")}
					</div>
				) : (
					<div className="divide-y divide-panel-border/60 overflow-hidden rounded-[14px] border border-panel-border/80 bg-panel-elevated/15">
						{activeLinks.map((link, index) => {
							const { protocol, endpoint } = parseProtocolAndEndpoint(link);
							const label =
								getConfigLabelFromLink(link) ||
								t("userDialog.links.configFallback", { index: index + 1 });
							const wgConf = wireguardLinkToConfig(link, username);
							const isQrOpen = expandedQrIndex === index;
							const uriCopied = copiedKey === `uri-${index}`;
							const b64Copied = copiedKey === `b64-${index}`;
							return (
								<div key={link} className="flex flex-col">
									<div className="flex items-center justify-between gap-2 px-3 py-2.5">
										<div className="min-w-0 flex-1">
											<div className="flex min-w-0 items-center gap-1.5">
												<span
													dir="ltr"
													className="shrink-0 rounded-[6px] border border-panel-border/80 bg-panel-surface px-1.5 py-0.5 text-[10px] font-semibold leading-none text-panel-text-muted [unicode-bidi:isolate]"
												>
													{protocol}
												</span>
												<span className="min-w-0 truncate text-[13px] font-medium text-panel-text">
													<AppleEmojiText>{label}</AppleEmojiText>
												</span>
											</div>
											{endpoint ? (
												<p
													dir="ltr"
													className="mt-0.5 truncate text-start text-[11px] text-panel-text-muted rb-tabular [unicode-bidi:isolate]"
												>
													{endpoint}
												</p>
											) : null}
										</div>
										<div className="flex shrink-0 items-center gap-1">
											<Button
												type="button"
												variant="ghost"
												size="icon-sm"
												title={t("copy")}
												aria-label={t("a11y.copyConfig")}
												onClick={() =>
													copyValue(
														`uri-${index}`,
														link,
														t("usersTable.configCopied"),
													)
												}
												className={cn(
													"size-8 rounded-[9px] max-md:size-11",
													uriCopied
														? "bg-green-600/12 text-green-700 dark:bg-panel-success/12 dark:text-panel-success"
														: "text-panel-text-secondary min-[769px]:hover:bg-panel-elevated min-[769px]:hover:text-panel-text",
												)}
											>
												{uriCopied ? (
													<Check aria-hidden="true" className="size-3.5" />
												) : (
													<Copy aria-hidden="true" className="size-3.5" />
												)}
											</Button>
											<Button
												type="button"
												variant="ghost"
												size="sm"
												title={t("qrHub.copyBase64")}
												onClick={() =>
													copyValue(`b64-${index}`, encodeBase64Safe(link))
												}
												className={cn(
													"h-8 rounded-[9px] px-2 text-[11px] font-semibold max-md:min-h-11",
													b64Copied
														? "bg-green-600/12 text-green-700 dark:bg-panel-success/12 dark:text-panel-success"
														: "text-panel-text-muted min-[769px]:hover:bg-panel-elevated min-[769px]:hover:text-panel-text",
												)}
											>
												{b64Copied ? "✓" : "B64"}
											</Button>
											<Button
												type="button"
												variant={isQrOpen ? "default" : "ghost"}
												size="icon-sm"
												aria-label={t("a11y.configQr")}
												onClick={() => {
													setExpandedQrIndex(isQrOpen ? null : index);
													setWgQrMode("config");
												}}
												className={cn(
													"size-8 rounded-[9px] max-md:size-11",
													isQrOpen
														? "bg-panel-accent text-white"
														: "text-panel-text-secondary min-[769px]:hover:bg-panel-elevated min-[769px]:hover:text-panel-text",
												)}
											>
												<QrCode aria-hidden="true" className="size-3.5" />
											</Button>
										</div>
									</div>
									{isQrOpen ? (
										<div className="flex flex-col items-center gap-3 border-t border-panel-border/50 bg-panel-surface/70 px-3 py-3.5">
											{wgConf ? (
												<div className="flex items-center gap-1 rounded-[10px] border border-panel-border/80 bg-panel-elevated/50 p-1">
													<button
														type="button"
														onClick={() => setWgQrMode("config")}
														className={cn(
															"h-7 cursor-pointer rounded-[7px] px-2.5 text-xs font-medium max-md:min-h-11",
															wgQrMode === "config"
																? "bg-panel-accent text-white"
																: "text-panel-text-secondary",
														)}
													>
														{t("qrHub.wgConfig")}
													</button>
													<button
														type="button"
														onClick={() => setWgQrMode("uri")}
														className={cn(
															"h-7 cursor-pointer rounded-[7px] px-2.5 text-xs font-medium max-md:min-h-11",
															wgQrMode === "uri"
																? "bg-panel-accent text-white"
																: "text-panel-text-secondary",
														)}
													>
														URI
													</button>
												</div>
											) : null}
											<div className="rounded-[16px] bg-white p-3 ring-1 ring-black/10">
												<QRCodeCanvas
													value={
														wgConf && wgQrMode === "config" ? wgConf : link
													}
													size={Math.min(qrSize, 190)}
													level="M"
													includeMargin={false}
												/>
											</div>
											{wgConf ? (
												<Button
													type="button"
													variant="outline"
													size="sm"
													onClick={() =>
														downloadTextFile(
															wgConf,
															`${username || "user"}-wg-${index + 1}.conf`,
														)
													}
													className="h-8 gap-1.5 rounded-[10px] border-panel-border/80 bg-panel-surface text-xs max-md:min-h-11"
												>
													<Download aria-hidden="true" className="size-3.5" />
													<span>.conf</span>
												</Button>
											) : null}
										</div>
									) : null}
								</div>
							);
						})}
					</div>
				)
			) : !formatText.trim() ? (
				<div className="rounded-[14px] border border-panel-border/75 bg-panel-elevated/20 px-4 py-8 text-center text-sm text-panel-text-muted">
					{t("userDialog.links.noConfigs")}
				</div>
			) : (
				<pre
					dir="ltr"
					className="max-h-[300px] overflow-auto rounded-[14px] border border-panel-border/80 bg-panel-elevated/30 p-3 text-start font-mono text-[11px] leading-relaxed text-panel-text [unicode-bidi:isolate]"
				>
					{formatText}
				</pre>
			)}
		</div>
	);
};

type VpnProfilesTabProps = {
	info: AdminSubscriptionInfo;
	qrSize: number;
};

type UnifiedProfileCard = {
	key: string;
	protocolLabel: string;
	title: string;
	filename: string;
	body: string;
	link?: string;
	contentType: string;
};

export const VpnProfilesTab: FC<VpnProfilesTabProps> = ({ info, qrSize }) => {
	const { t } = useTranslation();
	const [copiedKey, setCopiedKey] = useState<string | null>(null);
	const [qrOpenKey, setQrOpenKey] = useState<string | null>(null);

	useEffect(() => {
		if (!copiedKey) return undefined;
		const timer = window.setTimeout(() => setCopiedKey(null), 1500);
		return () => window.clearTimeout(timer);
	}, [copiedKey]);

	const cards: UnifiedProfileCard[] = [
		...(info.openvpn?.profiles ?? []).map((p: AdminOVProfile, i: number) => ({
			key: `ov-${p.host_tag}-${i}`,
			protocolLabel: "OpenVPN",
			title: p.remark || p.filename || p.host_tag,
			filename: p.filename || `openvpn-${i + 1}.ovpn`,
			body: p.body || "",
			contentType: "application/x-openvpn-profile",
		})),
		...(info.wireguard?.profiles ?? []).map((p: AdminWGProfile, i: number) => ({
			key: `wg-${p.host_tag}-${i}`,
			protocolLabel: "WireGuard",
			title: p.remark || p.host_name || p.filename || p.host_tag,
			filename: p.filename || `wireguard-${i + 1}.conf`,
			body: p.body || "",
			link: p.link,
			contentType: "text/plain; charset=utf-8",
		})),
		...(info.amneziawg?.profiles ?? []).map((p: AdminWGProfile, i: number) => ({
			key: `awg-${p.host_tag}-${i}`,
			protocolLabel: "AmneziaWG",
			title: p.remark || p.host_name || p.filename || p.host_tag,
			filename: p.filename || `amneziawg-${i + 1}.conf`,
			body: p.body || "",
			link: p.link,
			contentType: "text/plain; charset=utf-8",
		})),
	];

	const copyBody = (key: string, value: string) => {
		if (!value) return;
		void copyTextToClipboard(value)
			.then(() => {
				setCopiedKey(key);
				toast.success(t("copied"), { duration: 1600 });
			})
			.catch(() => toast.error(t("usersTable.copyFailed"), { duration: 1800 }));
	};

	return (
		<div className="flex flex-col gap-2.5">
			{cards.map((card) => {
				const isQrOpen = qrOpenKey === card.key;
				const canQr = Boolean(card.protocolLabel !== "OpenVPN" && card.body);
				return (
					<div
						key={card.key}
						className="overflow-hidden rounded-[14px] border border-panel-border/80 bg-panel-elevated/15"
					>
						<div className="flex items-center justify-between gap-2 px-3.5 py-2.5">
							<div className="flex min-w-0 flex-1 items-center gap-2">
								<Shield
									aria-hidden="true"
									className="size-4 shrink-0 text-panel-accent"
								/>
								<div className="min-w-0">
									<div className="flex items-center gap-1.5">
										<span
											dir="ltr"
											className="rounded-[6px] border border-panel-border/80 bg-panel-surface px-1.5 py-0.5 text-[10px] font-semibold leading-none text-panel-text-muted [unicode-bidi:isolate]"
										>
											{card.protocolLabel}
										</span>
										<span className="truncate text-[13px] font-semibold text-panel-text">
											<AppleEmojiText>{card.title}</AppleEmojiText>
										</span>
									</div>
									<p
										dir="ltr"
										className="mt-0.5 truncate text-start text-[11px] text-panel-text-muted [unicode-bidi:isolate]"
									>
										{card.filename}
									</p>
								</div>
							</div>
							<div className="flex shrink-0 items-center gap-1">
								<Button
									type="button"
									variant="ghost"
									size="icon-sm"
									aria-label={t("copy")}
									disabled={!card.body}
									onClick={() => copyBody(card.key, card.body)}
									className={cn(
										"size-8 rounded-[9px] max-md:size-11",
										copiedKey === card.key
											? "bg-green-600/12 text-green-700 dark:bg-panel-success/12 dark:text-panel-success"
											: "text-panel-text-secondary min-[769px]:hover:bg-panel-elevated min-[769px]:hover:text-panel-text",
									)}
								>
									{copiedKey === card.key ? (
										<Check aria-hidden="true" className="size-3.5" />
									) : (
										<Copy aria-hidden="true" className="size-3.5" />
									)}
								</Button>
								{canQr ? (
									<Button
										type="button"
										variant={isQrOpen ? "default" : "ghost"}
										size="icon-sm"
										aria-label={t("userDialog.links.qr")}
										onClick={() => setQrOpenKey(isQrOpen ? null : card.key)}
										className={cn(
											"size-8 rounded-[9px] max-md:size-11",
											isQrOpen
												? "bg-panel-accent text-white"
												: "text-panel-text-secondary min-[769px]:hover:bg-panel-elevated min-[769px]:hover:text-panel-text",
										)}
									>
										<QrCode aria-hidden="true" className="size-3.5" />
									</Button>
								) : null}
								<Button
									type="button"
									variant="outline"
									size="sm"
									disabled={!card.body}
									onClick={() =>
										downloadTextFile(card.body, card.filename, card.contentType)
									}
									className="h-8 gap-1 rounded-[9px] border-panel-border/80 bg-panel-surface px-2.5 text-xs max-md:min-h-11"
								>
									<Download aria-hidden="true" className="size-3.5" />
									<span>{t("download")}</span>
								</Button>
							</div>
						</div>
						{isQrOpen && canQr ? (
							<div className="flex justify-center border-t border-panel-border/50 bg-panel-surface/70 py-3.5">
								<div className="rounded-[16px] bg-white p-3 ring-1 ring-black/10">
									<QRCodeCanvas
										value={card.body}
										size={Math.min(qrSize, 190)}
										level="M"
										includeMargin={false}
									/>
								</div>
							</div>
						) : null}
					</div>
				);
			})}
		</div>
	);
};

type DirectEntry = {
	key: string;
	protocol: string;
	title: string;
	fields: Array<{ label: string; value: string }>;
};

export const DirectConnectionTab: FC<{ info: AdminSubscriptionInfo }> = ({
	info,
}) => {
	const { t } = useTranslation();
	const [copiedKey, setCopiedKey] = useState<string | null>(null);

	useEffect(() => {
		if (!copiedKey) return undefined;
		const timer = window.setTimeout(() => setCopiedKey(null), 1500);
		return () => window.clearTimeout(timer);
	}, [copiedKey]);

	const copyValue = (key: string, value: string) => {
		void copyTextToClipboard(value)
			.then(() => {
				setCopiedKey(key);
				toast.success(t("copied"), { duration: 1500 });
			})
			.catch(() => toast.error(t("usersTable.copyFailed"), { duration: 1800 }));
	};

	const pushRemote = (
		list: AdminRemoteAccessInfo[] | undefined,
		protocol: string,
		entries: DirectEntry[],
	) => {
		for (const [idx, item] of (list ?? []).entries()) {
			const fields: Array<{ label: string; value: string }> = [];
			if (item.server || item.address) {
				fields.push({
					label: t("qrHub.direct.server"),
					value: item.server || item.address,
				});
			}
			if (item.port > 0) {
				fields.push({
					label: t("qrHub.direct.port"),
					value: String(item.port),
				});
			}
			if (item.username) {
				fields.push({ label: t("username"), value: item.username });
			}
			if (item.password) {
				fields.push({
					label: t("qrHub.direct.password"),
					value: item.password,
				});
			}
			if (fields.length > 0) {
				entries.push({
					key: `${protocol}-${item.host_tag}-${idx}`,
					protocol,
					title: item.remark || item.host_name || item.host_tag || protocol,
					fields,
				});
			}
		}
	};

	const entries: DirectEntry[] = [];
	for (const [idx, item] of (info.l2tp ?? []).entries() as Iterable<
		[number, AdminL2TPInfo]
	>) {
		const fields: Array<{ label: string; value: string }> = [];
		if (item.server || item.address)
			fields.push({
				label: t("qrHub.direct.server"),
				value: item.server || item.address,
			});
		if (item.port > 0)
			fields.push({ label: t("qrHub.direct.port"), value: String(item.port) });
		if (item.username)
			fields.push({ label: t("username"), value: item.username });
		if (item.password)
			fields.push({ label: t("qrHub.direct.password"), value: item.password });
		if (item.ipsec_psk) fields.push({ label: "PSK", value: item.ipsec_psk });
		entries.push({
			key: `l2tp-${item.host_tag}-${idx}`,
			protocol: "L2TP/IPSec",
			title: item.remark || item.host_name || item.host_tag || "L2TP",
			fields,
		});
	}
	for (const [idx, item] of (info.pptp ?? []).entries() as Iterable<
		[number, AdminPPTPInfo]
	>) {
		const fields: Array<{ label: string; value: string }> = [];
		if (item.server || item.address)
			fields.push({
				label: t("qrHub.direct.server"),
				value: item.server || item.address,
			});
		if (item.port > 0)
			fields.push({ label: t("qrHub.direct.port"), value: String(item.port) });
		if (item.username)
			fields.push({ label: t("username"), value: item.username });
		if (item.password)
			fields.push({ label: t("qrHub.direct.password"), value: item.password });
		entries.push({
			key: `pptp-${item.host_tag}-${idx}`,
			protocol: "PPTP",
			title: item.remark || item.host_name || item.host_tag || "PPTP",
			fields,
		});
	}
	pushRemote(info.ikev2, "IKEv2", entries);
	pushRemote(info.anyconnect, "AnyConnect", entries);
	pushRemote(info.sstp, "SSTP", entries);
	pushRemote(info.gre, "GRE", entries);

	return (
		<div className="flex flex-col gap-3">
			{entries.map((entry) => {
				const guideText = `${entry.protocol} — ${entry.title}\n${entry.fields
					.map((f) => `${f.label}: ${f.value}`)
					.join("\n")}`;
				return (
					<div
						key={entry.key}
						className="overflow-hidden rounded-[14px] border border-panel-border/80 bg-panel-elevated/15"
					>
						<div className="flex items-center justify-between gap-2 border-b border-panel-border/60 bg-panel-surface/75 px-3.5 py-2.5">
							<div className="flex min-w-0 items-center gap-2">
								<Wifi
									aria-hidden="true"
									className="size-4 shrink-0 text-panel-accent"
								/>
								<span
									dir="ltr"
									className="rounded-[6px] border border-panel-border/80 bg-panel-elevated/60 px-1.5 py-0.5 text-[10px] font-semibold leading-none text-panel-text-muted [unicode-bidi:isolate]"
								>
									{entry.protocol}
								</span>
								<span className="truncate text-[13px] font-semibold text-panel-text">
									<AppleEmojiText>{entry.title}</AppleEmojiText>
								</span>
							</div>
							<Button
								type="button"
								variant="outline"
								size="sm"
								onClick={() => copyValue(`guide-${entry.key}`, guideText)}
								className={cn(
									"h-8 shrink-0 gap-1.5 rounded-[9px] px-2.5 text-xs max-md:min-h-11",
									copiedKey === `guide-${entry.key}`
										? "border-green-600/40 bg-green-600/12 text-green-700 dark:border-panel-success/40 dark:bg-panel-success/12 dark:text-panel-success"
										: "border-panel-border/80 bg-panel-surface text-panel-text-secondary",
								)}
							>
								{copiedKey === `guide-${entry.key}` ? (
									<Check aria-hidden="true" className="size-3.5" />
								) : (
									<Copy aria-hidden="true" className="size-3.5" />
								)}
								<span>{t("qrHub.direct.copyGuide")}</span>
							</Button>
						</div>
						<dl className="m-0 divide-y divide-panel-border/45">
							{entry.fields.map((field) => {
								const fieldKey = `${entry.key}-${field.label}`;
								const isCopied = copiedKey === fieldKey;
								return (
									<div
										key={fieldKey}
										className="flex items-center justify-between gap-2 px-3.5 py-2"
									>
										<dt className="shrink-0 text-xs text-panel-text-muted">
											{field.label}
										</dt>
										<dd className="m-0 flex min-w-0 items-center gap-1.5">
											<span
												dir="ltr"
												className="truncate text-xs font-medium text-panel-text rb-tabular [unicode-bidi:isolate]"
											>
												{field.value}
											</span>
											<Button
												type="button"
												variant="ghost"
												size="icon-sm"
												aria-label={t("copy")}
												onClick={() => copyValue(fieldKey, field.value)}
												className={cn(
													"size-7 shrink-0 rounded-[8px] max-md:size-11",
													isCopied
														? "bg-green-600/12 text-green-700 dark:bg-panel-success/12 dark:text-panel-success"
														: "text-panel-text-muted min-[769px]:hover:bg-panel-elevated min-[769px]:hover:text-panel-text",
												)}
											>
												{isCopied ? (
													<Check aria-hidden="true" className="size-3.5" />
												) : (
													<Copy aria-hidden="true" className="size-3.5" />
												)}
											</Button>
										</dd>
									</div>
								);
							})}
						</dl>
					</div>
				);
			})}
		</div>
	);
};
