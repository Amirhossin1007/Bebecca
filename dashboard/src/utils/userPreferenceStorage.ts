const NUM_USERS_PER_PAGE_LOCAL_STORAGE_KEY = "rebecca-num-users-per-page";
const NUM_ADMINS_PER_PAGE_LOCAL_STORAGE_KEY = "rebecca-num-admins-per-page";
const NUM_NODES_PER_PAGE_LOCAL_STORAGE_KEY = "rebecca-num-nodes-per-page";
const NUM_RECENT_ACTIONS_PER_PAGE_LOCAL_STORAGE_KEY =
	"rebecca-num-recent-actions-per-page";
const NUM_NODES_PER_PAGE_COOKIE_KEY = "rebecca-num-nodes-per-page";
const USERS_AUTO_REFRESH_INTERVAL_LOCAL_STORAGE_KEY =
	"rebecca-users-auto-refresh-interval";
const NUM_PER_PAGE_DEFAULT = 10;
const NUM_USERS_PER_PAGE_DEFAULT = 20;
const USERS_PAGE_SIZE_OPTIONS = new Set([10, 20, 30, 50, 100]);
const NUM_NODES_PER_PAGE_DEFAULT = 12;
const USERS_AUTO_REFRESH_INTERVAL_DEFAULT = 5_000;
const NODE_PAGE_SIZE_OPTIONS = new Set([12, 24, 48, 96, 100]);
const USERS_AUTO_REFRESH_INTERVAL_OPTIONS = new Set([
	0, 3_000, 5_000, 10_000, 30_000,
]);

const readPerPage = (key: string, defaultLimit = NUM_PER_PAGE_DEFAULT) => {
	if (typeof localStorage === "undefined") {
		return defaultLimit;
	}
	const value = localStorage.getItem(key) || defaultLimit.toString();
	return parseInt(value, 10) || defaultLimit;
};

const writePerPage = (key: string, value: string) => {
	if (typeof localStorage === "undefined") {
		return;
	}
	localStorage.setItem(key, value);
};

const readCookie = (key: string) => {
	if (typeof document === "undefined") {
		return "";
	}
	const prefix = `${encodeURIComponent(key)}=`;
	const item = document.cookie
		.split(";")
		.map((part) => part.trim())
		.find((part) => part.startsWith(prefix));
	return item ? decodeURIComponent(item.slice(prefix.length)) : "";
};

const writeCookie = (key: string, value: string) => {
	if (typeof document === "undefined") {
		return;
	}
	document.cookie = `${encodeURIComponent(key)}=${encodeURIComponent(
		value,
	)}; Max-Age=31536000; Path=/; SameSite=Lax`;
};

export const getUsersPerPageLimitSize = () => {
	const value = readPerPage(
		NUM_USERS_PER_PAGE_LOCAL_STORAGE_KEY,
		NUM_USERS_PER_PAGE_DEFAULT,
	);
	return USERS_PAGE_SIZE_OPTIONS.has(value) ? value : NUM_USERS_PER_PAGE_DEFAULT;
};
export const setUsersPerPageLimitSize = (value: string) =>
	writePerPage(NUM_USERS_PER_PAGE_LOCAL_STORAGE_KEY, value);

export const getAdminsPerPageLimitSize = () =>
	readPerPage(NUM_ADMINS_PER_PAGE_LOCAL_STORAGE_KEY);
export const setAdminsPerPageLimitSize = (value: string) =>
	writePerPage(NUM_ADMINS_PER_PAGE_LOCAL_STORAGE_KEY, value);

export const getRecentActionsPerPageLimitSize = () => {
	const value = readPerPage(NUM_RECENT_ACTIONS_PER_PAGE_LOCAL_STORAGE_KEY);
	return [10, 20, 30, 50, 100].includes(value) ? value : 20;
};
export const setRecentActionsPerPageLimitSize = (value: string) =>
	writePerPage(NUM_RECENT_ACTIONS_PER_PAGE_LOCAL_STORAGE_KEY, value);

export const getNodesPerPageLimitSize = () => {
	const raw =
		typeof localStorage === "undefined"
			? ""
			: localStorage.getItem(NUM_NODES_PER_PAGE_LOCAL_STORAGE_KEY) || "";
	const value =
		parseInt(
			raw ||
				readCookie(NUM_NODES_PER_PAGE_COOKIE_KEY) ||
				NUM_NODES_PER_PAGE_DEFAULT.toString(),
			10,
		) || NUM_NODES_PER_PAGE_DEFAULT;
	return NODE_PAGE_SIZE_OPTIONS.has(value) ? value : NUM_NODES_PER_PAGE_DEFAULT;
};

export const setNodesPerPageLimitSize = (value: string) => {
	writePerPage(NUM_NODES_PER_PAGE_LOCAL_STORAGE_KEY, value);
	writeCookie(NUM_NODES_PER_PAGE_COOKIE_KEY, value);
};

export const getUsersAutoRefreshInterval = () => {
	if (typeof localStorage === "undefined") {
		return USERS_AUTO_REFRESH_INTERVAL_DEFAULT;
	}
	const raw = localStorage.getItem(
		USERS_AUTO_REFRESH_INTERVAL_LOCAL_STORAGE_KEY,
	);
	if (raw === null) {
		return USERS_AUTO_REFRESH_INTERVAL_DEFAULT;
	}
	const parsed = Number.parseInt(raw, 10);
	return USERS_AUTO_REFRESH_INTERVAL_OPTIONS.has(parsed)
		? parsed
		: USERS_AUTO_REFRESH_INTERVAL_DEFAULT;
};

export const setUsersAutoRefreshInterval = (interval: number) => {
	if (typeof localStorage === "undefined") {
		return;
	}
	const normalized = USERS_AUTO_REFRESH_INTERVAL_OPTIONS.has(interval)
		? interval
		: USERS_AUTO_REFRESH_INTERVAL_DEFAULT;
	localStorage.setItem(
		USERS_AUTO_REFRESH_INTERVAL_LOCAL_STORAGE_KEY,
		String(normalized),
	);
};
