import * as React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { UsersOverviewBand } from "./UsersOverviewBand";

Object.assign(globalThis, { React });

describe("UsersOverviewBand", () => {
	it("renders 4 KPI cells and 5 status legend toggles without mini-card chrome", () => {
		const markup = renderToStaticMarkup(
			<UsersOverviewBand
				total={349}
				usersLimit={500}
				active={284}
				online={42}
				usage={6 * 1024 ** 4}
				breakdown={{
					active: 284,
					expired: 37,
					limited: 24,
					on_hold: 0,
					disabled: 4,
				}}
				locale="fa"
				selection={{ online: false, status: "active", usage: false }}
				onSelect={() => {}}
			/>,
		);

		expect(markup).toContain('data-slot="users-overview-band"');
		expect(markup).toContain("349");
		expect(markup).toContain("/ 500");
		expect(markup).toContain("284");
		expect(markup).toContain("42");
		expect(markup).toContain("37");
		expect(markup).toContain("24");
		expect(markup).toContain('aria-pressed="true"');
		expect(markup).toContain("tabular-nums");
		expect(markup).not.toContain('role="progressbar"');
	});
});
