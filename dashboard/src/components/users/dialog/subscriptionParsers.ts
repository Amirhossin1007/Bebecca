import type { SubscriptionFormatId } from "service/userSubscription";
import { getConfigLabelFromLink } from "utils/configLabel";

export const QR_MAX_UTF8_BYTES = 2200;

export type ParsedConfigItem = {
	id: string;
	protocol: string;
	label: string;
	endpoint: string;
	copyText: string;
	qrText: string;
};

const utf8Encoder = new TextEncoder();

export const utf8ByteLength = (text: string): number =>
	utf8Encoder.encode(text).length;

export const canRenderQr = (text: string): boolean =>
	Boolean(text) && utf8ByteLength(text) <= QR_MAX_UTF8_BYTES;

export const decodeBase64Safe = (raw: string): string => {
	const cleaned = raw.trim().replace(/\s+/g, "");
	if (!cleaned) return "";
	const normalized = cleaned.replace(/-/g, "+").replace(/_/g, "/");
	const padLen = (4 - (normalized.length % 4)) % 4;
	const padded = normalized + "=".repeat(padLen);
	try {
		const binary = atob(padded);
		const bytes = new Uint8Array(binary.length);
		for (let i = 0; i < binary.length; i += 1) {
			bytes[i] = binary.charCodeAt(i);
		}
		return new TextDecoder("utf-8", { fatal: false }).decode(bytes);
	} catch {
		return "";
	}
};

export const parseProtocolAndEndpoint = (link: string) => {
	const schemeEnd = link.indexOf("://");
	const rawProto =
		schemeEnd > 0 ? link.slice(0, schemeEnd).toLowerCase() : "cfg";
	const protocol = rawProto === "ss" ? "SS" : rawProto.toUpperCase();
	let endpoint = "";
	try {
		if (rawProto === "vmess") {
			const encoded = link.slice(schemeEnd + 3).split("#")[0];
			const decodedText = decodeBase64Safe(encoded);
			if (decodedText) {
				const decoded = JSON.parse(decodedText) as {
					add?: string;
					port?: string | number;
				};
				if (decoded.add) {
					endpoint = decoded.port
						? `${decoded.add}:${decoded.port}`
						: decoded.add;
				}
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

export const parseUriLines = (
	text: string,
	idPrefix: string,
	fallbackPrefix: string,
): ParsedConfigItem[] =>
	text
		.split(/\r?\n/)
		.map((line) => line.trim())
		.filter((line) => line.includes("://"))
		.map((line, idx) => {
			const { protocol, endpoint } = parseProtocolAndEndpoint(line);
			const label =
				getConfigLabelFromLink(line) ||
				endpoint ||
				`${fallbackPrefix} ${idx + 1}`;
			return {
				id: `${idPrefix}-${idx}-${line.slice(0, 48)}`,
				protocol,
				label,
				endpoint: endpoint && endpoint !== label ? endpoint : "",
				copyText: line,
				qrText: line,
			};
		});

const extractXrayEndpoint = (item: Record<string, unknown>) => {
	const outbounds = Array.isArray(item.outbounds) ? item.outbounds : [];
	const target =
		(outbounds.find(
			(ob) =>
				ob &&
				typeof ob === "object" &&
				!["freedom", "blackhole", "dns"].includes(
					String((ob as Record<string, unknown>).protocol ?? "").toLowerCase(),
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

export const parseXrayJsonItems = (text: string): ParsedConfigItem[] => {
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

export const parseOutlineItems = (text: string): ParsedConfigItem[] => {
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
			const items: ParsedConfigItem[] = [];
			rawList.forEach((entry, idx) => {
				if (typeof entry === "string") {
					const line = entry.trim();
					if (!line) return;
					const { protocol, endpoint } = parseProtocolAndEndpoint(line);
					const label =
						getConfigLabelFromLink(line) || endpoint || `Outline ${idx + 1}`;
					items.push({
						id: `outline-str-${idx}-${line.slice(0, 48)}`,
						protocol,
						label,
						endpoint: endpoint && endpoint !== label ? endpoint : "",
						copyText: line,
						qrText: line,
					});
					return;
				}
				if (entry && typeof entry === "object") {
					const obj = entry as Record<string, unknown>;
					const server = String(obj.server ?? obj.host ?? "").trim();
					const port = obj.server_port ?? obj.port;
					const endpoint = server
						? port
							? `${server}:${String(port)}`
							: server
						: "";
					const label =
						String(obj.name ?? obj.remarks ?? obj.tag ?? "").trim() ||
						endpoint ||
						`Outline ${idx + 1}`;
					items.push({
						id: `outline-obj-${label}-${idx}`,
						protocol: "SS",
						label,
						endpoint: endpoint && endpoint !== label ? endpoint : "",
						copyText: JSON.stringify(obj, null, 2),
						qrText: JSON.stringify(obj),
					});
				}
			});
			return items;
		} catch {
			return [];
		}
	}
	return parseUriLines(trimmed, "outline-uri", "Outline");
};

const SINGBOX_SKIP_TYPES = new Set([
	"direct",
	"block",
	"dns",
	"selector",
	"urltest",
]);

export const parseSingBoxItems = (text: string): ParsedConfigItem[] => {
	try {
		const parsed = JSON.parse(text) as unknown;
		if (!parsed || typeof parsed !== "object") return [];
		const record = parsed as Record<string, unknown>;
		const outbounds = Array.isArray(record.outbounds)
			? record.outbounds
			: Array.isArray(parsed)
				? parsed
				: [];
		const items: ParsedConfigItem[] = [];
		outbounds.forEach((entry, idx) => {
			if (!entry || typeof entry !== "object") return;
			const obj = entry as Record<string, unknown>;
			const rawType = String(obj.type ?? "")
				.trim()
				.toLowerCase();
			if (!rawType || SINGBOX_SKIP_TYPES.has(rawType)) return;
			const tag = String(obj.tag ?? "").trim();
			const server = String(obj.server ?? "").trim();
			const port = obj.server_port ?? obj.port;
			const endpoint = server
				? port
					? `${server}:${String(port)}`
					: server
				: "";
			const label = tag || endpoint || `${rawType.toUpperCase()} ${idx + 1}`;
			items.push({
				id: `singbox-${tag || endpoint || rawType}-${idx}`,
				protocol: rawType.toUpperCase(),
				label,
				endpoint: endpoint && endpoint !== label ? endpoint : "",
				copyText: JSON.stringify(obj, null, 2),
				qrText: JSON.stringify(obj),
			});
		});
		return items;
	} catch {
		return [];
	}
};

const unquoteYamlScalar = (raw: string): string => {
	const trimmed = raw.trim();
	if (
		(trimmed.startsWith('"') && trimmed.endsWith('"')) ||
		(trimmed.startsWith("'") && trimmed.endsWith("'"))
	) {
		return trimmed.slice(1, -1).replace(/\\"/g, '"').replace(/''/g, "'");
	}
	return trimmed;
};

const extractYamlField = (block: string, key: string): string => {
	const pattern = new RegExp(
		`(?:^|[,{\\s])${key}\\s*:\\s*("(?:[^"\\\\]|\\\\.)*"|'(?:[^']|'')*'|[^,}\\r\\n]+)`,
	);
	const match = pattern.exec(block);
	return match ? unquoteYamlScalar(match[1]) : "";
};

export const parseClashItems = (text: string): ParsedConfigItem[] => {
	const lines = text.split(/\r?\n/);
	let inProxies = false;
	const rawBlocks: string[] = [];
	let current: string[] | null = null;
	let itemIndent = -1;

	const flush = () => {
		if (current && current.length > 0) {
			rawBlocks.push(current.join("\n").trimEnd());
		}
		current = null;
	};

	for (const line of lines) {
		const trimmed = line.trim();
		if (!inProxies) {
			if (/^proxies\s*:\s*$/.test(trimmed)) {
				inProxies = true;
			}
			continue;
		}
		if (!trimmed || trimmed.startsWith("#")) {
			if (current) current.push(line);
			continue;
		}
		const indent = line.search(/\S/);
		if (indent === 0 && !trimmed.startsWith("-")) {
			flush();
			break;
		}
		if (trimmed.startsWith("- ") || trimmed === "-") {
			if (itemIndent === -1 || indent <= itemIndent) {
				flush();
				itemIndent = indent;
				current = [line];
				continue;
			}
		}
		if (current) {
			current.push(line);
		}
	}
	flush();

	return rawBlocks
		.map((block, idx) => {
			const name = extractYamlField(block, "name");
			const type = extractYamlField(block, "type");
			const server = extractYamlField(block, "server");
			const port = extractYamlField(block, "port");
			if (!name && !type && !server) return null;
			const endpoint = server ? (port ? `${server}:${port}` : server) : "";
			const protocol = (type || "PROXY").toUpperCase();
			const label = name || endpoint || `Proxy ${idx + 1}`;
			return {
				id: `clash-${label}-${idx}`,
				protocol,
				label,
				endpoint: endpoint && endpoint !== label ? endpoint : "",
				copyText: block,
				qrText: block,
			};
		})
		.filter((item): item is ParsedConfigItem => item !== null);
};

export const parseFormatItems = (
	format: SubscriptionFormatId,
	text: string,
): ParsedConfigItem[] => {
	if (!text.trim()) return [];
	switch (format) {
		case "links":
			return parseUriLines(text, "link", "Config");
		case "links-base64":
		case "v2ray":
		case "shadowrocket": {
			const direct = parseUriLines(text, format, "Config");
			if (direct.length > 0) return direct;
			const decoded = decodeBase64Safe(text);
			return decoded ? parseUriLines(decoded, `${format}-b64`, "Config") : [];
		}
		case "xray-json":
		case "v2ray-json":
			return parseXrayJsonItems(text);
		case "outline":
			return parseOutlineItems(text);
		case "sing-box":
			return parseSingBoxItems(text);
		case "clash":
		case "clash-meta":
			return parseClashItems(text);
		default:
			return [];
	}
};
