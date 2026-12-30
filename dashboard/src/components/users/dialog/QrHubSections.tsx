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
import { type FC, useEffect, useMemo, useState } from "react";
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
	{
		id: "shadowrocket",
		labelKey: "qrHub.format.shadowrocket",
		fallback: "Shadowrocket",
	},
];

type ParsedConfigItem = {
	id: string;
	protocol: string;
	label: string;
	endpoint: string;
	copyText: string;
	qrText: string;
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
		return value;
	}
};

const safeFilenameSlug = (raw: string) =>
	raw
		.trim()
		.toLowerCase()
		.replace(/[^a-z0-9._-]+/g, "-")
		.replace(/^[-_.]+|[-_.]+$/g, "") || "config";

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

const extractXrayEndpoint = (item: Record<string, unknown>) => {
	const outbounds = Array.isArray(item.outbounds) ? item.outbounds : [];
	const target =
		(outbounds.find(
			(ob) =>
				ob &&
				typeof ob === "object" &&
				!["freedom", "blackhole", "dns"].includes(
					String((ob as Record<string, unknown>).protocol ?? ""),
				),
		) as Record<string, unknown> | undefined) ?? item;
	const protocol = String(target.protocol ?? "XRAY").toUpperCase();
	const settings = target.settings as Record<string, unknown> | undefined;
	const vnext = Array.isArray(settings?.vnext) ? settings.vnext : [];
	const servers = Array.isArray(settings?.servers) ? settings.servers : [];
	const first = (vnext[0] ?? servers[0]) as Record<string, unknown> | undefined;
	const address = String(first?.address ?? "");
	const port = first?.port ? String(first.port) : "";
	const endpoint = address ? (port ? `${address}:${port}` : address) : "";
	return { protocol, endpoint };
};

const parseXrayJsonItems = (text: string): ParsedConfigItem[] => {
	try {
		const parsed = JSON.parse(text) as unknown;
		const list = Array.isArray(parsed)
			? parsed
			: parsed && typeof parsed === "object"
				? [parsed]
				: [];
		return list
			.filter(
				(entry): entry is Record<string, unknown> =>
					Boolean(entry) && typeof entry === "object",
			)
			.map((entry, idx) => {
				const { protocol, endpoint } = extractXrayEndpoint(entry);
				const remarks = String(entry.remarks ?? entry.remark ?? "").trim();
				const serialized = JSON.stringify(entry, null, 2);
				return {
					id: `xray-${remarks || endpoint || protocol}-${idx}`,
					protocol,
					label: remarks || endpoint || `Config ${idx + 1}`,
					endpoint: remarks ? endpoint : "",
					copyText: serialized,
					qrText: JSON.stringify(entry),
				};
			});
	} catch {
		return [];
	}
};

const parseOutlineItems = (text: string): ParsedConfigItem[] => {
	const trimmed = text.trim();
	if (!trimmed) return [];
	if (trimmed.startsWith("{") || trimmed.startsWith("[")) {
		try {
			const parsed = JSON.parse(trimmed) as unknown;
			const record =
				parsed && typeof parsed === "object" && !Array.isArray(parsed)
					? (parsed as Record<string, unknown>)
					: null;
			const rawList = Array.isArray(parsed)
				? parsed
				: Array.isArray(record?.servers)
					? record.servers
					: [parsed];
			return rawList
				.filter(
					(entry): entry is Record<string, unknown> =>
						Boolean(entry) && typeof entry === "object",
				)
				.map((entry, idx) => {
					const server = String(entry.server ?? entry.host ?? "").trim();
					const port = entry.server_port ?? entry.port;
					const endpoint = server
						? port
							? `${server}:${String(port)}`
							: server
						: "";
					const label =
						String(entry.name ?? entry.remarks ?? entry.tag ?? "").trim() ||
						endpoint ||
						`Outline ${idx + 1}`;
					return {
						id: `outline-${label}-${idx}`,
						protocol: "SS",
						label,
						endpoint: endpoint && endpoint !== label ? endpoint : "",
						copyText: JSON.stringify(entry, null, 2),
						qrText: JSON.stringify(entry),
					};
				});
		} catch {
			return [];
		}
	}
	return trimmed
		.split(/\r?\n/)
		.map((line) => line.trim())
		.filter((line) => line.length > 0)
		.map((line, idx) => {
			const { protocol, endpoint } = parseProtocolAndEndpoint(line);
			const label =
				getConfigLabelFromLink(line) || endpoint || `Outline ${idx + 1}`;
			return {
				id: `outline-uri-${line}-${idx}`,
				protocol,
				label,
				endpoint: endpoint && endpoint !== label ? endpoint : "",
				copyText: line,
				qrText: line,
			};
		});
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
	const formatList = useMemo(
		() =>
			availableFormats
				? FORMAT_LABELS.filter((item) => availableFormats.includes(item.id))
				: FORMAT_LABELS.slice(0, 1),
		[availableFormats],
	);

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
	const [expandedQrKey, setExpandedQrKey] = useState<string | null>(null);
	const [copiedQrKey, setCopiedQrKey] = useState<string | null>(null);
	const [wgQrMode, setWgQrMode] = useState<"config" | "uri">("config");

	useEffect(() => {
		if (!copiedQrKey) return undefined;
		const timer = window.setTimeout(() => setCopiedQrKey(null), 1800);
		return () => window.clearTimeout(timer);
	}, [copiedQrKey]);

	const copyQrCanvasImage = async (
		buttonEl: HTMLButtonElement | null,
		key: string,
		fallbackText: string,
	) => {
		const canvas = buttonEl?.querySelector("canvas");
		if (!canvas || !navigator.clipboard?.write) {
			copyValue(key, fallbackText);
			return;
		}
		const blob = await new Promise<Blob | null>((resolve) =>
			canvas.toBlob(resolve, "image/png"),
		);
		if (!blob) {
			copyValue(key, fallbackText);
			return;
		}
		await navigator.clipboard
			.write([new ClipboardItem({ "image/png": blob })])
			.then(() => {
				setCopiedQrKey(key);
				toast.success(t("usersTable.qrCopied"), { duration: 1600 });
			})
			.catch(() => copyValue(key, fallbackText));
	};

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
		setExpandedQrKey(null);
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

	const parsedItems = useMemo<ParsedConfigItem[]>(() => {
		if (selectedFormat === "xray-json") return parseXrayJsonItems(formatText);
		if (selectedFormat === "outline") return parseOutlineItems(formatText);
		if (selectedFormat === "links-base64") {
			return fallbackLinks.map((link, idx) => {
				const { protocol, endpoint } = parseProtocolAndEndpoint(link);
				const label =
					getConfigLabelFromLink(link) ||
					t("userDialog.links.configFallback", { index: idx + 1 });
				const encoded = encodeBase64Safe(link);
				return {
					id: `b64-${link}`,
					protocol,
					label,
					endpoint,
					copyText: encoded,
					qrText: encoded,
				};
			});
		}
		if (selectedFormat === "shadowrocket" && formatText.trim()) {
			return formatText
				.trim()
				.split(/\r?\n/)
				.map((line) => line.trim())
				.filter((line) => line.includes("://"))
				.map((line, idx) => {
					const { protocol, endpoint } = parseProtocolAndEndpoint(line);
					const label =
						getConfigLabelFromLink(line) ||
						t("userDialog.links.configFallback", { index: idx + 1 });
					return {
						id: `sr-${line}`,
						protocol,
						label,
						endpoint,
						copyText: line,
						qrText: line,
					};
				});
		}
		return [];
	}, [fallbackLinks, formatText, selectedFormat, t]);

	const activeLinks = selectedFormat === "links" ? fallbackLinks : [];

	const renderItemRow = (item: ParsedConfigItem, wgConf?: string | null) => {
		const isQrOpen = expandedQrKey === item.id;
		const isCopied = copiedKey === item.id;
		return (
			<div key={item.id} className="flex flex-col">
				<div className="flex items-center justify-between gap-2 px-3 py-2.5">
					<div className="min-w-0 flex-1">
						<div className="flex min-w-0 items-center gap-1.5">
							<span
								dir="ltr"
								className="shrink-0 rounded-[6px] border border-panel-border/80 bg-panel-surface px-1.5 py-0.5 text-[10px] font-semibold leading-none text-panel-text-muted [unicode-bidi:isolate]"
							>
								{item.protocol}
							</span>
							<span className="min-w-0 truncate text-[13px] font-medium text-panel-text">
								<AppleEmojiText>{item.label}</AppleEmojiText>
							</span>
						</div>
						{item.endpoint ? (
							<p
								dir="ltr"
								className="mt-0.5 truncate text-start text-[11px] text-panel-text-muted rb-tabular [unicode-bidi:isolate]"
							>
								{item.endpoint}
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
								copyValue(item.id, item.copyText, t("usersTable.configCopied"))
							}
							className={cn(
								"size-8 rounded-[9px] max-md:size-11",
								isCopied
									? "bg-green-600/12 text-green-700 dark:bg-panel-success/12 dark:text-panel-success"
									: "text-panel-text-secondary min-[769px]:hover:bg-panel-elevated min-[769px]:hover:text-panel-text",
							)}
						>
							{isCopied ? (
								<Check aria-hidden="true" className="size-3.5" />
							) : (
								<Copy aria-hidden="true" className="size-3.5" />
							)}
						</Button>
						<Button
							type="button"
							variant={isQrOpen ? "default" : "ghost"}
							size="icon-sm"
							aria-label={t("a11y.configQr")}
							onClick={() => {
								setExpandedQrKey(isQrOpen ? null : item.id);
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
						<button
							type="button"
							title={t("qrcodeDialog.clickToCopy")}
							aria-label={t("qrcodeDialog.clickToCopy")}
							onClick={(event) =>
								void copyQrCanvasImage(
									event.currentTarget,
									item.id,
									wgConf && wgQrMode === "config" ? wgConf : item.qrText,
								)
							}
							className={cn(
								"relative cursor-pointer touch-manipulation rounded-[16px] bg-white p-3 transition-[transform,box-shadow] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] active:scale-[0.98] focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-panel-accent",
								copiedQrKey === item.id
									? "ring-2 ring-green-600/80 shadow-[0_8px_24px_-6px_rgba(22,163,74,0.28)]"
									: "ring-1 ring-black/10 min-[769px]:hover:ring-black/20",
							)}
						>
							<QRCodeCanvas
								value={wgConf && wgQrMode === "config" ? wgConf : item.qrText}
								size={Math.min(qrSize, 190)}
								level="M"
								includeMargin={false}
							/>
							{copiedQrKey === item.id ? (
								<span className="pointer-events-none absolute inset-x-2 bottom-2 flex items-center justify-center">
									<span className="inline-flex items-center gap-1 rounded-full bg-green-600 px-2 py-0.5 text-[10px] font-semibold text-white shadow-md">
										<Check aria-hidden="true" className="size-3 shrink-0" />
										<span>{t("usersTable.qrImageCopied")}</span>
									</span>
								</span>
							) : null}
						</button>
						{wgConf ? (
							<Button
								type="button"
								variant="outline"
								size="sm"
								onClick={() =>
									downloadTextFile(
										wgConf,
										`${safeFilenameSlug(username || "user")}-${safeFilenameSlug(item.label)}.conf`,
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
	};

	return (
		<div className="flex flex-col gap-3">
			{formatList.length > 1 ? (
				<div
					className={cn(
						"flex gap-1.5 overflow-x-auto pb-0.5 [-ms-overflow-style:none] [scrollbar-width:none] sm:grid sm:overflow-visible sm:pb-0 [&::-webkit-scrollbar]:hidden",
						formatList.length === 2 && "sm:grid-cols-2",
						formatList.length === 3 && "sm:grid-cols-3",
						formatList.length === 4 && "sm:grid-cols-4",
						formatList.length >= 5 &&
							formatList.length <= 6 &&
							"sm:grid-cols-3",
						formatList.length >= 7 && "sm:grid-cols-4",
					)}
				>
					{formatList.map((item) => {
						const active = item.id === selectedFormat;
						return (
							<button
								key={item.id}
								type="button"
								onClick={() => setSelectedFormat(item.id)}
								className={cn(
									"inline-flex h-8 shrink-0 cursor-pointer items-center justify-center rounded-[10px] border px-2.5 text-xs font-medium whitespace-nowrap transition-[background-color,border-color,color] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] max-md:min-h-11 max-md:px-3",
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
							: selectedFormat === "links"
								? t("userDialog.links.copyAllConfigs")
								: t("copy")}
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
							return renderItemRow(
								{
									id: link,
									protocol,
									label,
									endpoint,
									copyText: link,
									qrText: link,
								},
								wgConf,
							);
						})}
					</div>
				)
			) : !formatText.trim() ? (
				<div className="rounded-[14px] border border-panel-border/75 bg-panel-elevated/20 px-4 py-8 text-center text-sm text-panel-text-muted">
					{t("userDialog.links.noConfigs")}
				</div>
			) : parsedItems.length > 0 ? (
				<div className="flex flex-col gap-3">
					<div className="flex flex-col gap-1.5">
						<span className="text-[11px] font-semibold text-panel-text-muted">
							{t("qrHub.itemsList")}
						</span>
						<div className="divide-y divide-panel-border/60 overflow-hidden rounded-[14px] border border-panel-border/80 bg-panel-elevated/15">
							{parsedItems.map((item) => renderItemRow(item))}
						</div>
					</div>
					<details className="overflow-hidden rounded-[14px] border border-panel-border/70 bg-panel-elevated/20">
						<summary className="cursor-pointer px-3 py-2 text-xs font-medium text-panel-text-secondary select-none">
							{t("qrHub.fullFile")}
						</summary>
						<pre
							dir="ltr"
							className="max-h-[220px] overflow-auto border-t border-panel-border/60 p-3 text-start font-mono text-[11px] leading-relaxed text-panel-text [unicode-bidi:isolate]"
						>
							{formatText}
						</pre>
					</details>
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
		...(info.openvpn?.profiles ?? []).map((p: AdminOVProfile) => ({
			key: `ov-${p.host_tag}-${p.filename}`,
			protocolLabel: "OpenVPN",
			title: p.remark || p.filename || p.host_tag,
			filename: p.filename || "openvpn.ovpn",
			body: p.body || "",
			contentType: "application/x-openvpn-profile",
		})),
		...(info.wireguard?.profiles ?? []).map((p: AdminWGProfile) => ({
			key: `wg-${p.host_tag}-${p.filename}`,
			protocolLabel: "WireGuard",
			title: p.remark || p.host_name || p.filename || p.host_tag,
			filename: p.filename || "wireguard.conf",
			body: p.body || "",
			link: p.link,
			contentType: "text/plain; charset=utf-8",
		})),
		...(info.amneziawg?.profiles ?? []).map((p: AdminWGProfile) => ({
			key: `awg-${p.host_tag}-${p.filename}`,
			protocolLabel: "AmneziaWG",
			title: p.remark || p.host_name || p.filename || p.host_tag,
			filename: p.filename || "amneziawg.conf",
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
		for (const item of list ?? []) {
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
					key: `${protocol}-${item.host_tag}-${item.inbound_tag}`,
					protocol,
					title: item.remark || item.host_name || item.host_tag || protocol,
					fields,
				});
			}
		}
	};

	const entries: DirectEntry[] = [];
	for (const item of (info.l2tp ?? []) as AdminL2TPInfo[]) {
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
			key: `l2tp-${item.host_tag}-${item.inbound_tag}`,
			protocol: "L2TP/IPSec",
			title: item.remark || item.host_name || item.host_tag || "L2TP",
			fields,
		});
	}
	for (const item of (info.pptp ?? []) as AdminPPTPInfo[]) {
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
			key: `pptp-${item.host_tag}-${item.inbound_tag}`,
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
