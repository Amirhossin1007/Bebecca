import { afterEach, describe, expect, it } from "vitest";

import {
	getUsersAutoRefreshInterval,
	setUsersAutoRefreshInterval,
} from "utils/userPreferenceStorage";
import {
	buildNextLiveUserStats,
	hasActiveUserOverlay,
	hasOpenUserModal,
	shouldTriggerBackgroundUsersRefresh,
	USERS_BACKGROUND_REFRESH_MIN_MS,
} from "./useOnlineUsersPolling";

const createMemoryStorage = () => {
	const store = new Map<string, string>();
	return {
		getItem: (key: string) => store.get(key) ?? null,
		setItem: (key: string, value: string) => {
			store.set(key, value);
		},
		removeItem: (key: string) => {
			store.delete(key);
		},
		clear: () => {
			store.clear();
		},
	};
};

describe("useOnlineUsersPolling helpers", () => {
	const originalLocalStorage = globalThis.localStorage;
	const originalDocument = globalThis.document;

	afterEach(() => {
		Object.defineProperty(globalThis, "localStorage", {
			configurable: true,
			value: originalLocalStorage,
		});
		Object.defineProperty(globalThis, "document", {
			configurable: true,
			value: originalDocument,
		});
	});

	it("persists valid users auto-refresh intervals and rejects invalid ones", () => {
		Object.defineProperty(globalThis, "localStorage", {
			configurable: true,
			value: createMemoryStorage(),
		});

		expect(getUsersAutoRefreshInterval()).toBe(5_000);

		setUsersAutoRefreshInterval(30_000);
		expect(getUsersAutoRefreshInterval()).toBe(30_000);

		setUsersAutoRefreshInterval(0);
		expect(getUsersAutoRefreshInterval()).toBe(0);

		setUsersAutoRefreshInterval(12_345);
		expect(getUsersAutoRefreshInterval()).toBe(5_000);
	});

	it("returns null when incoming live user stats match previous state", () => {
		const alicePrev = {
			is_online: true,
			upload_speed: 120,
			download_speed: 340,
		};
		const bobPrev = {
			is_online: false,
			upload_speed: 0,
			download_speed: 0,
		};
		const current = {
			alice: alicePrev,
			bob: bobPrev,
		};

		const unchanged = buildNextLiveUserStats(
			current,
			[{ username: "alice" }, { username: "bob" }],
			new Set(["alice"]),
			{ alice: { upload_speed: 120, download_speed: 340 } },
		);

		expect(unchanged).toBeNull();

		const partialUpdate = buildNextLiveUserStats(
			current,
			[{ username: "alice" }, { username: "bob" }],
			new Set(["alice"]),
			{ alice: { upload_speed: 999, download_speed: 340 } },
		);

		expect(partialUpdate).not.toBeNull();
		expect(partialUpdate?.alice).toEqual({
			is_online: true,
			upload_speed: 999,
			download_speed: 340,
		});
		expect(partialUpdate?.bob).toBe(bobPrev);
	});

	it("throttles background user list refreshes cleanly", () => {
		const now = 100_000;
		expect(shouldTriggerBackgroundUsersRefresh(now, 0, now + 60_000)).toBe(
			false,
		);
		expect(
			shouldTriggerBackgroundUsersRefresh(
				now,
				3_000,
				now + USERS_BACKGROUND_REFRESH_MIN_MS - 1,
			),
		).toBe(false);
		expect(
			shouldTriggerBackgroundUsersRefresh(
				now,
				3_000,
				now + USERS_BACKGROUND_REFRESH_MIN_MS,
			),
		).toBe(true);
		expect(
			shouldTriggerBackgroundUsersRefresh(now, 30_000, now + 20_000),
		).toBe(false);
		expect(
			shouldTriggerBackgroundUsersRefresh(now, 30_000, now + 30_000),
		).toBe(true);
	});

	it("detects open user dialogs so polling pauses during edits", () => {
		const idleState = {
			isCreatingNewUser: false,
			editingUser: null,
			quickEditUser: null,
			QRcodeLinks: null,
			resetUsageUser: null,
			revokeSubscriptionUser: null,
		};

		expect(hasOpenUserModal(idleState as never)).toBe(false);
		expect(
			hasOpenUserModal({
				...idleState,
				editingUser: { username: "alice" },
			} as never),
		).toBe(true);
		expect(
			hasOpenUserModal({
				...idleState,
				QRcodeLinks: ["vless://..."],
			} as never),
		).toBe(true);
	});

	it("detects open row dropdown menus or filter popovers in DOM overlay check", () => {
		const idleState = {
			isCreatingNewUser: false,
			editingUser: null,
			quickEditUser: null,
			QRcodeLinks: null,
			resetUsageUser: null,
			revokeSubscriptionUser: null,
		};

		Object.defineProperty(globalThis, "document", {
			configurable: true,
			value: {
				querySelector: () => null,
			},
		});
		expect(hasActiveUserOverlay(idleState as never)).toBe(false);

		Object.defineProperty(globalThis, "document", {
			configurable: true,
			value: {
				querySelector: (selector: string) =>
					selector.includes("dropdown-menu-content") ? {} : null,
			},
		});
		expect(hasActiveUserOverlay(idleState as never)).toBe(true);

		Object.defineProperty(globalThis, "document", {
			configurable: true,
			value: {
				querySelector: (selector: string) =>
					selector.includes("context-menu-content") ? {} : null,
			},
		});
		expect(hasActiveUserOverlay(idleState as never)).toBe(true);
	});
});
