import { apiBaseURL, fetch as apiFetch } from "service/http";

export type SubscriptionFormatId =
	| "links"
	| "links-base64"
	| "v2ray"
	| "v2ray-json"
	| "xray-json"
	| "sing-box"
	| "clash"
	| "clash-meta"
	| "outline"
	| "happ"
	| "incy"
	| "shadowrocket"
	| "openvpn"
	| "wireguard"
	| "amneziawg";

export type AdminOVProfile = {
	host_tag: string;
	inbound_tag: string;
	remark: string;
	filename: string;
	download_url?: string;
	body?: string;
};

export type AdminWGProfile = {
	host_tag: string;
	host_name: string;
	inbound_tag: string;
	remark: string;
	filename: string;
	download_url?: string;
	link?: string;
	body?: string;
	server: string;
	address: string;
	port: number;
	client_address: string;
	client_public_key: string;
	server_public_key: string;
};

export type AdminL2TPInfo = {
	host_tag: string;
	host_name: string;
	inbound_tag: string;
	remark: string;
	server: string;
	address: string;
	port: number;
	ike_port: number;
	natt_port: number;
	tunnel_port: number;
	username: string;
	password: string;
	ipsec_psk: string;
};

export type AdminPPTPInfo = {
	host_tag: string;
	host_name: string;
	inbound_tag: string;
	remark: string;
	server: string;
	address: string;
	port: number;
	username: string;
	password: string;
};

export type AdminRemoteAccessInfo = {
	host_tag: string;
	host_name: string;
	inbound_tag: string;
	remark: string;
	server: string;
	address: string;
	port: number;
	protocol: string;
	auth_mode: string;
	username?: string;
	password?: string;
	dns?: string[];
	client_address?: string;
	server_address?: string;
	mtu?: number;
	ttl?: number;
};

export type AdminSubscriptionUser = {
	id: number;
	username: string;
	status: string;
	subscription_url?: string | null;
	key_subscription_url?: string | null;
	subscription_urls?: Record<string, string> | null;
	links?: string[] | null;
	credential_key?: string | null;
};

export type AdminSubscriptionInfo = {
	user: AdminSubscriptionUser;
	available_formats: SubscriptionFormatId[];
	openvpn: {
		downloads: string[];
		profiles: AdminOVProfile[];
	};
	wireguard: {
		downloads: string[];
		links: string[];
		profiles: AdminWGProfile[];
	};
	amneziawg: {
		downloads: string[];
		profiles: AdminWGProfile[];
	};
	l2tp: AdminL2TPInfo[];
	pptp: AdminPPTPInfo[];
	ikev2: AdminRemoteAccessInfo[];
	anyconnect: AdminRemoteAccessInfo[];
	sstp: AdminRemoteAccessInfo[];
	gre: AdminRemoteAccessInfo[];
};

const parseDispositionFilename = (header: string | null, fallback: string) => {
	if (!header) return fallback;
	const match = /filename="?([^";]+)"?/i.exec(header);
	return match?.[1]?.trim() || fallback;
};

export const formatAbsoluteLink = (link?: string | null) => {
	if (!link) return "";
	if (link.startsWith("/") && typeof window !== "undefined") {
		return `${window.location.origin}${link}`;
	}
	return link;
};

export const fetchAdminSubscriptionInfo = (
	username: string,
	signal?: AbortSignal,
) =>
	apiFetch<AdminSubscriptionInfo>(
		`/user/${encodeURIComponent(username)}/subscription/info`,
		{ signal },
	);

export const fetchAdminSubscriptionFormat = async (
	username: string,
	format: SubscriptionFormatId,
	options?: { host?: string; signal?: AbortSignal },
): Promise<{ text: string; filename: string; contentType: string }> => {
	const params = new URLSearchParams();
	if (options?.host?.trim()) {
		params.set("host", options.host.trim());
	}
	const qs = params.toString();
	const base = apiBaseURL.replace(/\/$/, "");
	const path = `${base}/user/${encodeURIComponent(username)}/subscription/${encodeURIComponent(format)}${qs ? `?${qs}` : ""}`;
	const response = await window.fetch(path, {
		method: "GET",
		credentials: "include",
		cache: "no-store",
		signal: options?.signal,
	});
	if (!response.ok) {
		let detail = `HTTP ${response.status}`;
		try {
			const payload = (await response.json()) as {
				detail?: string;
				error?: string;
				message?: string;
			};
			detail = payload.detail || payload.error || payload.message || detail;
		} catch {}
		const error = new Error(detail) as Error & { status?: number };
		error.status = response.status;
		throw error;
	}
	const text = await response.text();
	const contentType =
		response.headers.get("Content-Type") || "text/plain; charset=utf-8";
	const defaultExt =
		format === "openvpn"
			? ".ovpn"
			: format === "wireguard" || format === "amneziawg"
				? ".conf"
				: format.includes("json") || format === "sing-box"
					? ".json"
					: format.includes("clash")
						? ".yaml"
						: ".txt";
	const filename = parseDispositionFilename(
		response.headers.get("Content-Disposition"),
		`${username}-${format}${defaultExt}`,
	);
	return { text, filename, contentType };
};

export const downloadTextFile = (
	text: string,
	filename: string,
	contentType = "text/plain; charset=utf-8",
) => {
	const blob = new Blob([text], { type: contentType });
	const url = URL.createObjectURL(blob);
	const anchor = document.createElement("a");
	anchor.href = url;
	anchor.download = filename;
	document.body.appendChild(anchor);
	anchor.click();
	anchor.remove();
	window.setTimeout(() => URL.revokeObjectURL(url), 1000);
};
