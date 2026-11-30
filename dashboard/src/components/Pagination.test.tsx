import * as React from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { Pagination } from "./Pagination";

Object.assign(globalThis, { React });

describe("Pagination", () => {
	it("renders range indicator, compact page ratio, and hover-safe navigation buttons", () => {
		const markup = renderToStaticMarkup(
			<Pagination
				total={45}
				limit={20}
				offset={20}
				onPageChange={() => {}}
				onPageSizeChange={() => {}}
			/>,
		);

		expect(markup).toContain("21–40");
		expect(markup).toContain("45");
		expect(markup).toContain("2 / 3");
		expect(markup).toContain("min-[769px]:hover:text-panel-text");
	});
});
