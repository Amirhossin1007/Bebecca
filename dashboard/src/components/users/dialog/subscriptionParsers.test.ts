import { describe, expect, it } from "vitest";
import {
	canRenderQr,
	decodeBase64Safe,
	parseClashItems,
	parseFormatItems,
	parseOutlineItems,
	parseSingBoxItems,
	QR_MAX_UTF8_BYTES,
	utf8ByteLength,
} from "./subscriptionParsers";

describe("subscriptionParsers", () => {
	it("parses outline servers array of URI strings and objects", () => {
		const stringServers = JSON.stringify({
			servers: [
				"ss://YWVzLTI1Ni1nY206cGFzcw==@1.2.3.4:8388#DE-Outline",
				"ss://YWVzLTI1Ni1nY206cGFzcw==@5.6.7.8:443#NL-Outline",
			],
		});
		const parsedStrings = parseOutlineItems(stringServers);
		expect(parsedStrings).toHaveLength(2);
		expect(parsedStrings[0].protocol).toBe("SS");
		expect(parsedStrings[0].label).toBe("DE-Outline");
		expect(parsedStrings[0].endpoint).toBe("1.2.3.4:8388");
		expect(parsedStrings[0].copyText).toContain("1.2.3.4:8388");

		const objectServers = JSON.stringify({
			servers: [
				{ name: "FI-Node", server: "fi.example.com", server_port: 9000 },
			],
		});
		const parsedObjects = parseOutlineItems(objectServers);
		expect(parsedObjects).toHaveLength(1);
		expect(parsedObjects[0].label).toBe("FI-Node");
		expect(parsedObjects[0].endpoint).toBe("fi.example.com:9000");
	});

	it("decodes base64 subscriptions safely for links-base64, v2ray, and shadowrocket", () => {
		const raw = [
			"vless://11111111-1111-1111-1111-111111111111@de.example.com:443?type=ws#DE-VLESS",
			"trojan://secret@nl.example.com:443#NL-Trojan",
		].join("\n");
		const encoded = Buffer.from(raw, "utf-8").toString("base64");
		expect(decodeBase64Safe(encoded)).toBe(raw);
		const items = parseFormatItems("links-base64", encoded);
		expect(items).toHaveLength(2);
		expect(items[0].protocol).toBe("VLESS");
		expect(items[0].label).toBe("DE-VLESS");
		expect(items[1].protocol).toBe("TROJAN");
		expect(items[1].endpoint).toBe("nl.example.com:443");
	});

	it("parses sing-box outbounds and filters meta outbounds", () => {
		const payload = JSON.stringify({
			outbounds: [
				{ type: "direct", tag: "direct" },
				{ type: "block", tag: "block" },
				{ type: "dns", tag: "dns-out" },
				{ type: "selector", tag: "select" },
				{ type: "urltest", tag: "auto" },
				{
					type: "vless",
					tag: "TR-Istanbul",
					server: "tr.example.com",
					server_port: 443,
				},
			],
		});
		const items = parseSingBoxItems(payload);
		expect(items).toHaveLength(1);
		expect(items[0].protocol).toBe("VLESS");
		expect(items[0].label).toBe("TR-Istanbul");
		expect(items[0].endpoint).toBe("tr.example.com:443");
	});

	it("parses both flow-style and block-style clash proxies", () => {
		const yaml = [
			"port: 7890",
			"proxies:",
			'  - { name: "DE Flow", type: vless, server: de.example.com, port: 443 }',
			"  - name: NL Block",
			"    type: trojan",
			"    server: nl.example.com",
			"    port: 8443",
			"proxy-groups:",
			"  - name: AUTO",
		].join("\n");
		const items = parseClashItems(yaml);
		expect(items).toHaveLength(2);
		expect(items[0].label).toBe("DE Flow");
		expect(items[0].protocol).toBe("VLESS");
		expect(items[0].endpoint).toBe("de.example.com:443");
		expect(items[1].label).toBe("NL Block");
		expect(items[1].protocol).toBe("TROJAN");
		expect(items[1].endpoint).toBe("nl.example.com:8443");
	});

	it("guards QR capacity using UTF-8 byte length", () => {
		expect(canRenderQr("https://example.com/sub")).toBe(true);
		expect(canRenderQr("")).toBe(false);
		const hugeAscii = "a".repeat(QR_MAX_UTF8_BYTES + 1);
		expect(canRenderQr(hugeAscii)).toBe(false);
		const multibyte = "س".repeat(Math.floor(QR_MAX_UTF8_BYTES / 2) + 1);
		expect(utf8ByteLength(multibyte)).toBeGreaterThan(QR_MAX_UTF8_BYTES);
		expect(canRenderQr(multibyte)).toBe(false);
	});
});
