import { afterEach, describe, expect, it, vi } from "vitest";

import {
	formatExpiryClock,
	formatExpiryDuration,
	getExpiryTickerState,
	subscribeExpiryTick,
} from "./UserExpiryCountdown";

describe("UserExpiryCountdown ticker", () => {
	afterEach(() => {
		vi.useRealTimers();
	});

	it("shares a single live and a single coarse interval across many subscribers", () => {
		vi.useFakeTimers();
		const setIntervalSpy = vi.spyOn(globalThis, "setInterval");
		const clearIntervalSpy = vi.spyOn(globalThis, "clearInterval");

		const liveCleanups = Array.from({ length: 50 }, () =>
			subscribeExpiryTick("live", vi.fn()),
		);
		const coarseCleanups = Array.from({ length: 50 }, () =>
			subscribeExpiryTick("coarse", vi.fn()),
		);

		expect(setIntervalSpy).toHaveBeenCalledTimes(2);
		expect(getExpiryTickerState()).toEqual({
			liveCount: 50,
			coarseCount: 50,
			hasLiveTimer: true,
			hasCoarseTimer: true,
		});

		for (const cleanup of liveCleanups) cleanup();
		expect(getExpiryTickerState().hasLiveTimer).toBe(false);
		expect(clearIntervalSpy).toHaveBeenCalledTimes(1);

		for (const cleanup of coarseCleanups) cleanup();
		expect(getExpiryTickerState()).toEqual({
			liveCount: 0,
			coarseCount: 0,
			hasLiveTimer: false,
			hasCoarseTimer: false,
		});
		expect(clearIntervalSpy).toHaveBeenCalledTimes(2);
	});

	it("formats expiry clocks and coarse durations deterministically", () => {
		expect(formatExpiryClock(3661)).toBe("01:01:01");
		expect(formatExpiryDuration(2 * 86400 + 3 * 3600)).toBe("2D, 3H");
		expect(formatExpiryDuration(1200)).toBe("<1H");
	});
});
