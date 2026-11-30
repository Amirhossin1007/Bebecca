import * as React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { UserLinksTab } from "./UserLinksTab";

Object.assign(globalThis, { React });

describe("UserLinksTab", () => {
	it("renders host Apple emojis, protocol badges, and color-safe copied states", () => {
		const markup = renderToStaticMarkup(
			<UserLinksTab
				username="alice"
				subscriptionLinks={[
					{
						key: "primary",
						label: "Primary Subscription",
						url: "https://sub.example.com/alice",
					},
				]}
				configItems={[
					{
						label: "🇩🇪 Germany ⚡ Direct",
						link: "vless://uuid@example.com:443#Germany",
					},
				]}
				configLinksText="vless://uuid@example.com:443#Germany"
				copiedKey="primary"
				onCopy={() => {}}
				onOpenQr={() => {}}
			/>,
		);

		expect(markup).toContain('aria-label="🇩🇪"');
		expect(markup).toContain('aria-label="⚡"');
		expect(markup).toContain("apple-emoji");
		expect(markup).toContain("VLESS");
		expect(markup).toContain("Primary Subscription");
		expect(markup).toContain("min-[769px]:hover:text-emerald-700");
	});
});
