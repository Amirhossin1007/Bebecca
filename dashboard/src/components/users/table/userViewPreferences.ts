export const USER_OPTIONAL_FIELDS = [
	{ id: "service", requiresTraffic: false, requiresPrivileged: false },
	{ id: "speed", requiresTraffic: true, requiresPrivileged: false },
	{ id: "remaining_traffic", requiresTraffic: true, requiresPrivileged: false },
	{ id: "group", requiresTraffic: false, requiresPrivileged: false },
	{ id: "tags", requiresTraffic: false, requiresPrivileged: false },
	{
		id: "lifetime_used_traffic",
		requiresTraffic: true,
		requiresPrivileged: false,
	},
	{ id: "created_at", requiresTraffic: false, requiresPrivileged: false },
	{ id: "last_connection", requiresTraffic: false, requiresPrivileged: false },
	{
		id: "data_limit_reset_strategy",
		requiresTraffic: true,
		requiresPrivileged: false,
	},
	{ id: "admin", requiresTraffic: false, requiresPrivileged: true },
	{ id: "id", requiresTraffic: false, requiresPrivileged: false },
] as const;

export type UserViewFieldId = (typeof USER_OPTIONAL_FIELDS)[number]["id"];
export type UserViewMode = "auto" | "custom";

export type UserViewPreferences = {
	version: 1;
	mode: UserViewMode;
	desktop: UserViewFieldId[];
	mobileExpanded: UserViewFieldId[];
};

const KNOWN_FIELD_IDS = new Set<string>(
	USER_OPTIONAL_FIELDS.map((field) => field.id),
);

export const defaultUserView = (): UserViewPreferences => ({
	version: 1,
	mode: "auto",
	desktop: [],
	mobileExpanded: [],
});

export const getAllowedUserViewFields = (
	canViewTraffic: boolean,
	hasPrivilegedRole: boolean,
): UserViewFieldId[] =>
	USER_OPTIONAL_FIELDS.filter(
		(field) =>
			(!field.requiresTraffic || canViewTraffic) &&
			(!field.requiresPrivileged || hasPrivilegedRole),
	).map((field) => field.id);

const cleanFieldList = (value: unknown): UserViewFieldId[] => {
	if (!Array.isArray(value)) return [];
	const seen = new Set<UserViewFieldId>();
	const result: UserViewFieldId[] = [];
	for (const item of value) {
		if (
			typeof item === "string" &&
			KNOWN_FIELD_IDS.has(item) &&
			!seen.has(item as UserViewFieldId)
		) {
			seen.add(item as UserViewFieldId);
			result.push(item as UserViewFieldId);
		}
	}
	return result;
};

export const normalizeUserView = (value: unknown): UserViewPreferences => {
	if (!value || typeof value !== "object") return defaultUserView();
	const raw = value as Record<string, unknown>;
	if (raw.version !== 1) return defaultUserView();
	return {
		version: 1,
		mode: raw.mode === "custom" ? "custom" : "auto",
		desktop: cleanFieldList(raw.desktop),
		mobileExpanded: cleanFieldList(raw.mobileExpanded),
	};
};

export const userViewStorageKey = (username: string) =>
	`rebecca-users-view:${encodeURIComponent(username || "default")}`;

export const readUserView = (username: string): UserViewPreferences => {
	try {
		const raw = localStorage.getItem(userViewStorageKey(username));
		if (!raw) return defaultUserView();
		return normalizeUserView(JSON.parse(raw));
	} catch {
		return defaultUserView();
	}
};

export const writeUserView = (
	username: string,
	value: UserViewPreferences,
): boolean => {
	try {
		localStorage.setItem(
			userViewStorageKey(username),
			JSON.stringify(normalizeUserView(value)),
		);
		return true;
	} catch {
		return false;
	}
};

export const getAutoDesktopOptionalFields = (
	viewportWidth: number,
	allowedFields: UserViewFieldId[],
): UserViewFieldId[] => {
	const allowed = new Set(allowedFields);
	const desired: UserViewFieldId[] = [];
	if (viewportWidth >= 1200) {
		desired.push("service");
	}
	if (viewportWidth >= 1380) {
		desired.push("speed", "remaining_traffic");
	}
	if (viewportWidth >= 1600) {
		desired.push("group", "tags");
	}
	if (viewportWidth >= 1760) {
		desired.push("lifetime_used_traffic", "created_at");
	}
	return desired.filter((id) => allowed.has(id));
};

export const resolveActiveDesktopOptionalFields = (
	prefs: UserViewPreferences,
	viewportWidth: number,
	allowedFields: UserViewFieldId[],
): UserViewFieldId[] => {
	if (prefs.mode === "custom") {
		const allowed = new Set(allowedFields);
		return prefs.desktop.filter((id) => allowed.has(id));
	}
	return getAutoDesktopOptionalFields(viewportWidth, allowedFields);
};
