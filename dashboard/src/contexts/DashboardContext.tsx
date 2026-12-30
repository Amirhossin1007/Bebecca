import type { HostClientInbound } from "utils/hostClientSettings";
import type { FinalMaskObject } from "utils/finalmask";
import { fetch } from "service/http";
import type {
	AdvancedUserActionPayload,
	AdvancedUserActionResponse,
	User,
	UserCreate,
	UserCreateWithService,
	UserListItem,
	UsersListResponse,
} from "types/User";
import { queryClient } from "utils/react-query";
import { matchesSearch } from "utils/searchMatch";
import { getUsersPerPageLimitSize } from "utils/userPreferenceStorage";
import { create } from "zustand";
import { subscribeWithSelector } from "zustand/middleware";

const DEFAULT_SORT = "-created_at";

const StatisticsQueryKey = ["statistics-query-key"] as const;

export type FilterType = {
	search?: string;
	matchCase?: boolean;
	matchWholeWord?: boolean;
	limit?: number;
	offset?: number;
	sort: string;
	status?: "active" | "disabled" | "limited" | "expired" | "on_hold";
	advancedFilters?: string[];
	owner?: string;
	serviceId?: number;
	groups?: string[];
	tags?: string[];
	tagMatchAll?: boolean;
};
export type ProtocolType =
	| "vmess"
	| "vless"
	| "trojan"
	| "shadowsocks"
	| "hysteria"
	| "masque";

export type FilterUsageType = {
	start?: string;
	end?: string;
	granularity?: "day" | "hour";
};

const USERS_CACHE_WINDOW_MS = 60 * 60 * 1000;

const createEmptyUsersResponse = (): UsersListResponse => ({
	users: [],
	total: 0,
	active_total: 0,
	users_limit: null,
	status_breakdown: {},
	usage_total: null,
	online_total: null,
});

const createDefaultFilters = (): FilterType => ({
	limit: getUsersPerPageLimitSize(),
	sort: DEFAULT_SORT,
	advancedFilters: [],
	owner: undefined,
	serviceId: undefined,
	groups: [],
	tags: [],
	tagMatchAll: false,
});

const sanitizeFilterQuery = (query: FilterType): FilterType => {
	const normalized: FilterType = {
		sort: query.sort || DEFAULT_SORT,
	};
	(Object.keys(query) as (keyof FilterType)[]).forEach((key) => {
		if (key === "sort") {
			return;
		}
		const value = query[key];
		if (Array.isArray(value)) {
			if (value.length === 0) {
				return;
			}
			(normalized as any)[key] = value;
			return;
		}
		if (value === undefined || value === null || value === "") {
			return;
		}
		(normalized as any)[key] = value;
	});
	return normalized;
};

const buildUsersCacheKey = (query: FilterType): string => {
	return JSON.stringify(
		Object.keys(query)
			.sort()
			.map((key) => [key, query[key as keyof FilterType]]),
	);
};

const isAbortError = (error: unknown): boolean => {
	if (!error || typeof error !== "object") {
		return false;
	}
	const maybeError = error as { name?: string; message?: string };
	return (
		maybeError.name === "AbortError" || maybeError.message === "AbortError"
	);
};

const getUserSearchRank = (
	user: UserListItem,
	search: string,
	options: { matchCase: boolean; matchWholeWord: boolean },
): number => {
	const normalizedSearch = search.trim();
	if (!normalizedSearch) {
		return Number.MAX_SAFE_INTEGER;
	}
	const username = user.username ?? "";
	if (
		options.matchCase
			? username === normalizedSearch
			: username.toLocaleLowerCase() === normalizedSearch.toLocaleLowerCase()
	) {
		return 0;
	}
	if (matchesSearch(username, normalizedSearch, options)) {
		return 1;
	}
	const searchableValues = [
		user.subscription_url,
		...(user.subscription_urls ? Object.values(user.subscription_urls) : []),
		...(user.links ?? []),
		user.service_name,
		user.admin_username,
	].filter((value): value is string => Boolean(value));
	return searchableValues.some((value) =>
		matchesSearch(value, normalizedSearch, options),
	)
		? 2
		: Number.MAX_SAFE_INTEGER;
};

const normalizeUsersListResponse = (
	response: UsersListResponse,
	query: FilterType,
): UsersListResponse => {
	const seen = new Set<string>();
	let users = (response.users ?? []).filter((user) => {
		const key = user.username || user.subscription_url;
		if (!key || seen.has(key)) {
			return false;
		}
		seen.add(key);
		return true;
	});
	const total = response.total ?? users.length;
	const search = query.search?.trim();
	const searchOptions = {
		matchCase: Boolean(query.matchCase),
		matchWholeWord: Boolean(query.matchWholeWord),
	};
	if (search && users.length > total) {
		const rankedMatches = users
			.map((user, index) => ({
				user,
				index,
				rank: getUserSearchRank(user, search, searchOptions),
			}))
			.filter((entry) => entry.rank < Number.MAX_SAFE_INTEGER)
			.sort((a, b) => a.rank - b.rank || a.index - b.index)
			.map((entry) => entry.user);
		if (rankedMatches.length >= Math.max(total, 1)) {
			users = rankedMatches.slice(0, Math.max(total, 0));
		} else if (total >= 0) {
			users = users.slice(0, total);
		}
	}
	return {
		...response,
		users,
		total,
	};
};

export type InboundType = HostClientInbound & {
	method?: string;
	finalmask?: FinalMaskObject | null;
	tag: string;
	protocol: ProtocolType;
	network: string;
	tls: string;
	header_type?: string;
	alpn?: string;
	flow?: string;
	settings?: Record<string, unknown>;
	port?: number;
};
export type Inbounds = Map<ProtocolType, InboundType[]>;

export type LiveUserStats = {
	is_online: boolean;
	upload_speed: number;
	download_speed: number;
};

type DashboardStateType = {
	isCreatingNewUser: boolean;
	cloningUser: User | null;
	editingUser: User | null | undefined;
	editingUserInitialTab: number | null;
	quickEditUser: { user: UserListItem; field: "expire" | "data_limit" } | null;
	version: string | null;
	users: UsersListResponse;
	usersError: string | null;
	liveUserStats: Record<number, LiveUserStats>;
	linkTemplates?: Record<string, string[]>; // Link templates for generating user links
	inbounds: Inbounds;
	loading: boolean;
	isUserLimitReached: boolean;
	filters: FilterType;
	subscribeUrl: string | null;
	QRcodeLinks: string[] | null;
	qrCodeUsername: string | null;
	qrCodeInitialTab: "subscription" | "configs" | "vpn" | "direct" | null;
	isEditingNodes: boolean;
	isResetingAllUsage: boolean;
	lastUsersFetchAt: number | null;
	usersCacheKey: string | null;
	usersCacheAuthToken: string | null;
	resetUsageUser: UserListItem | null;
	revokeSubscriptionUser: UserListItem | null;
	isEditingCore: boolean;
	onCreateUser: (isOpen: boolean) => void;
	onCloneUser: (user: User | UserListItem | null) => void;
	onEditingUser: (
		user: User | UserListItem | null,
		initialTab?: number,
	) => void;
	onResetAllUsage: (isResetingAllUsage: boolean) => void;
	refetchUsers: (
		force?: boolean,
		options?: { silent?: boolean },
	) => Promise<UsersListResponse>;
	resetAllUsage: () => Promise<void>;
	onFilterChange: (filters: Partial<FilterType>) => void;
	deleteUser: (user: UserListItem) => Promise<void>;
	createUser: (user: UserCreate) => Promise<void>;
	createUserWithService: (user: UserCreateWithService) => Promise<User>;
	editUser: (userId: number, body: Partial<UserCreate>) => Promise<void>;
	fetchUserUsage: (user: UserListItem, query: FilterUsageType) => Promise<void>;
	setQRCode: (
		links: string[] | null,
		username?: string | null,
		initialTab?: "subscription" | "configs" | "vpn" | "direct" | null,
	) => void;
	setSubLink: (subscribeURL: string | null) => void;
	onEditingNodes: (isEditingNodes: boolean) => void;
	resetDataUsage: (user: UserListItem) => Promise<void>;
	revokeSubscription: (user: UserListItem) => Promise<void>;
	performBulkUserAction: (
		payload: AdvancedUserActionPayload,
	) => Promise<AdvancedUserActionResponse>;
	onEditingCore: (isEditingCore: boolean) => void;
};

let usersFetchSequence = 0;
let usersAbortController: AbortController | null = null;
let usersInFlightKey: string | null = null;
let usersInFlightPromise: Promise<UsersListResponse> | null = null;
let inboundsFetchSequence = 0;
let inboundsAbortController: AbortController | null = null;
let editingUserFetchSequence = 0;

const areValuesEqual = (left: unknown, right: unknown): boolean => {
	if (Object.is(left, right)) return true;
	if (
		typeof left !== "object" ||
		typeof right !== "object" ||
		left === null ||
		right === null
	) {
		return false;
	}
	if (Array.isArray(left) || Array.isArray(right)) {
		if (!Array.isArray(left) || !Array.isArray(right)) return false;
		if (left.length !== right.length) return false;
		return left.every((item, index) => areValuesEqual(item, right[index]));
	}
	const leftRecord = left as Record<string, unknown>;
	const rightRecord = right as Record<string, unknown>;
	const leftKeys = Object.keys(leftRecord).filter(
		(key) => leftRecord[key] !== undefined,
	);
	const rightKeys = Object.keys(rightRecord).filter(
		(key) => rightRecord[key] !== undefined,
	);
	if (leftKeys.length !== rightKeys.length) return false;
	return leftKeys.every(
		(key) =>
			Object.hasOwn(rightRecord, key) &&
			areValuesEqual(leftRecord[key], rightRecord[key]),
	);
};

const fetchUsers = (
	query: FilterType,
	options: { force?: boolean; silent?: boolean } = {},
): Promise<UsersListResponse> => {
	const sanitizedQuery = sanitizeFilterQuery(query);
	const cacheKey = buildUsersCacheKey(sanitizedQuery);
	const currentAuthToken = "session";
	const { lastUsersFetchAt, usersCacheKey, usersCacheAuthToken, users } =
		useDashboard.getState();
	const now = Date.now();

	if (
		!options.force &&
		lastUsersFetchAt &&
		usersCacheKey === cacheKey &&
		usersCacheAuthToken === currentAuthToken &&
		now - lastUsersFetchAt < USERS_CACHE_WINDOW_MS
	) {
		return Promise.resolve(users);
	}

	if (!options.force && usersInFlightPromise && usersInFlightKey === cacheKey) {
		return usersInFlightPromise;
	}

	const requestId = ++usersFetchSequence;
	usersAbortController?.abort();
	const abortController = new AbortController();
	usersAbortController = abortController;
	usersInFlightKey = cacheKey;
	if (!options.silent) {
		useDashboard.setState({ loading: true });
	}
	const requestQuery: Record<string, unknown> = {
		...sanitizedQuery,
	};
	if (sanitizedQuery.advancedFilters?.length) {
		requestQuery.filter = sanitizedQuery.advancedFilters;
	}
	if (sanitizedQuery.owner) {
		requestQuery.admin = sanitizedQuery.owner;
	}
	if (sanitizedQuery.serviceId !== undefined) {
		requestQuery.service_id = sanitizedQuery.serviceId;
	}
	if (sanitizedQuery.groups?.length) {
		requestQuery.group_id = sanitizedQuery.groups;
	}
	if (sanitizedQuery.tags?.length) {
		requestQuery.tag = sanitizedQuery.tags;
		if (sanitizedQuery.tagMatchAll) {
			requestQuery.tag_match = "all";
		}
	}
	requestQuery.match_case = Boolean(sanitizedQuery.matchCase);
	requestQuery.match_whole_word = Boolean(sanitizedQuery.matchWholeWord);
	requestQuery.links = true;
	delete requestQuery.advancedFilters;
	delete requestQuery.owner;
	delete requestQuery.serviceId;
	delete requestQuery.groups;
	delete requestQuery.tags;
	delete requestQuery.tagMatchAll;
	delete requestQuery.matchCase;
	delete requestQuery.matchWholeWord;

	const requestPromise = fetch<UsersListResponse>("/users", {
		query: requestQuery,
		signal: abortController.signal,
	})
		.then((usersResponse) => {
			if (requestId !== usersFetchSequence || abortController.signal.aborted) {
				return useDashboard.getState().users;
			}
			const normalizedResponse = normalizeUsersListResponse(
				usersResponse,
				sanitizedQuery,
			);
			const previousState = useDashboard.getState();
			const previousUsers = new Map(
				previousState.users.users.map((user) => [user.username, user]),
			);
			let allRowsUnchanged =
				normalizedResponse.users.length === previousState.users.users.length;
			normalizedResponse.users = normalizedResponse.users.map((user, index) => {
				const previous = previousUsers.get(user.username);
				const uploadSpeed = user.upload_speed ?? previous?.upload_speed;
				const downloadSpeed = user.download_speed ?? previous?.download_speed;
				const mergedUser: UserListItem = { ...user };
				if (uploadSpeed !== undefined) {
					mergedUser.upload_speed = uploadSpeed;
				}
				if (downloadSpeed !== undefined) {
					mergedUser.download_speed = downloadSpeed;
				}
				if (previous && areValuesEqual(previous, mergedUser)) {
					if (previousState.users.users[index] !== previous) {
						allRowsUnchanged = false;
					}
					return previous;
				}
				allRowsUnchanged = false;
				return mergedUser;
			});
			const limit = normalizedResponse.users_limit ?? null;
			const activeTotal = normalizedResponse.active_total ?? null;
			const isUserLimitReached =
				limit !== null &&
				limit !== undefined &&
				limit > 0 &&
				activeTotal !== null
					? activeTotal >= limit
					: false;
			const isResponseUnchanged =
				allRowsUnchanged &&
				normalizedResponse.total === previousState.users.total &&
				normalizedResponse.active_total === previousState.users.active_total &&
				normalizedResponse.online_total === previousState.users.online_total &&
				normalizedResponse.usage_total === previousState.users.usage_total &&
				normalizedResponse.users_limit === previousState.users.users_limit &&
				areValuesEqual(
					normalizedResponse.status_breakdown,
					previousState.users.status_breakdown,
				) &&
				areValuesEqual(
					normalizedResponse.link_templates,
					previousState.linkTemplates,
				);
			const nextUsersResponse = isResponseUnchanged
				? previousState.users
				: normalizedResponse;
			if (
				isResponseUnchanged &&
				previousState.isUserLimitReached === isUserLimitReached &&
				previousState.usersCacheKey === cacheKey
			) {
				useDashboard.setState({
					lastUsersFetchAt: Date.now(),
					usersCacheAuthToken: currentAuthToken,
				});
				return previousState.users;
			}
			const nextLinkTemplates = areValuesEqual(
				previousState.linkTemplates,
				nextUsersResponse.link_templates,
			)
				? previousState.linkTemplates
				: nextUsersResponse.link_templates;
			useDashboard.setState({
				users: nextUsersResponse,
				usersError: null,
				linkTemplates: nextLinkTemplates,
				isUserLimitReached,
				lastUsersFetchAt: Date.now(),
				usersCacheKey: cacheKey,
				usersCacheAuthToken: currentAuthToken,
			});
			return nextUsersResponse;
		})
		.catch((error) => {
			if (
				requestId !== usersFetchSequence ||
				abortController.signal.aborted ||
				isAbortError(error)
			) {
				return useDashboard.getState().users;
			}
			console.error("Failed to fetch users:", error);
			if (options.silent) {
				return useDashboard.getState().users;
			}
			const emptyResponse = createEmptyUsersResponse();
			const errorMessage =
				error instanceof Error && error.message
					? error.message
					: "Failed to load users";
			useDashboard.setState({
				users: emptyResponse,
				usersError: errorMessage,
				linkTemplates: undefined,
				isUserLimitReached: false,
				lastUsersFetchAt: null,
				usersCacheKey: null,
				usersCacheAuthToken: null,
			});
			return emptyResponse;
		})
		.finally(() => {
			if (requestId === usersFetchSequence) {
				if (usersAbortController === abortController) {
					usersAbortController = null;
					usersInFlightKey = null;
					usersInFlightPromise = null;
				}
				if (!options.silent || useDashboard.getState().loading) {
					useDashboard.setState({ loading: false });
				}
			}
		});
	usersInFlightPromise = requestPromise;
	return requestPromise;
};

export const fetchInbounds = () => {
	const requestId = ++inboundsFetchSequence;
	inboundsAbortController?.abort();
	const abortController = new AbortController();
	inboundsAbortController = abortController;
	return fetch("/inbounds", { signal: abortController.signal })
		.then((inbounds: Inbounds) => {
			if (
				requestId !== inboundsFetchSequence ||
				abortController.signal.aborted
			) {
				return;
			}
			useDashboard.setState({
				inbounds: new Map(Object.entries(inbounds)) as Inbounds,
			});
		})
		.catch((error) => {
			if (
				requestId !== inboundsFetchSequence ||
				abortController.signal.aborted ||
				isAbortError(error)
			) {
				return;
			}
			console.error("Failed to fetch inbounds:", error);
			useDashboard.setState({ inbounds: new Map() });
		})
		.finally(() => {
			if (requestId === inboundsFetchSequence) {
				if (inboundsAbortController === abortController) {
					inboundsAbortController = null;
				}
			}
		});
};

export const clearDashboardCache = () => {
	usersFetchSequence += 1;
	inboundsFetchSequence += 1;
	editingUserFetchSequence += 1;
	usersAbortController?.abort();
	inboundsAbortController?.abort();
	usersAbortController = null;
	usersInFlightKey = null;
	usersInFlightPromise = null;
	inboundsAbortController = null;
	useDashboard.setState({
		users: createEmptyUsersResponse(),
		usersError: null,
		liveUserStats: {},
		linkTemplates: undefined,
		inbounds: new Map(),
		loading: false,
		isUserLimitReached: false,
		lastUsersFetchAt: null,
		usersCacheKey: null,
		usersCacheAuthToken: null,
		editingUser: null,
		editingUserInitialTab: null,
		cloningUser: null,
		quickEditUser: null,
		resetUsageUser: null,
		revokeSubscriptionUser: null,
		subscribeUrl: null,
		QRcodeLinks: null,
		qrCodeUsername: null,
		qrCodeInitialTab: null,
		filters: createDefaultFilters(),
	});
};

export const useDashboard = create(
	subscribeWithSelector<DashboardStateType>((set, get) => ({
		version: null,
		editingUser: null,
		editingUserInitialTab: null,
		quickEditUser: null,
		isCreatingNewUser: false,
		cloningUser: null,
		QRcodeLinks: null,
		qrCodeUsername: null,
		qrCodeInitialTab: null,
		subscribeUrl: null,
		users: createEmptyUsersResponse(),
		usersError: null,
		liveUserStats: {},
		loading: true,
		isUserLimitReached: false,
		isResetingAllUsage: false,
		lastUsersFetchAt: null,
		usersCacheKey: null,
		usersCacheAuthToken: null,
		isEditingNodes: false,
		resetUsageUser: null,
		revokeSubscriptionUser: null,
		filters: createDefaultFilters(),
		inbounds: new Map(),
		isEditingCore: false,
		refetchUsers: (force = false, options) =>
			fetchUsers(get().filters, { force, silent: options?.silent }),
		resetAllUsage: () => {
			return fetch(`/users/reset`, { method: "POST" }).then(() => {
				get().onResetAllUsage(false);
				get().refetchUsers(true);
			});
		},
		onResetAllUsage: (isResetingAllUsage) => set({ isResetingAllUsage }),
		onCreateUser: (isCreatingNewUser) =>
			set(
				isCreatingNewUser
					? { isCreatingNewUser: true }
					: { isCreatingNewUser: false, cloningUser: null },
			),
		onCloneUser: (sourceUser) => {
			if (!sourceUser) {
				editingUserFetchSequence += 1;
				set({ cloningUser: null, isCreatingNewUser: false });
				return;
			}
			const requestId = ++editingUserFetchSequence;
			set({
				editingUser: null,
				editingUserInitialTab: null,
				cloningUser: null,
				isCreatingNewUser: false,
			});
			fetch(`/users/by-id/${sourceUser.id}`)
				.then((fullUser: User) => {
					if (requestId !== editingUserFetchSequence) return;
					set({ cloningUser: fullUser, isCreatingNewUser: true });
				})
				.catch(() => {
					if (requestId !== editingUserFetchSequence) return;
					set({ cloningUser: sourceUser as User, isCreatingNewUser: true });
				});
		},
		onEditingUser: (editingUser, initialTab) => {
			if (!editingUser) {
				editingUserFetchSequence += 1;
				set({ editingUser: null, editingUserInitialTab: null });
				return;
			}
			const requestId = ++editingUserFetchSequence;
			set({
				editingUser: editingUser as User,
				editingUserInitialTab: initialTab ?? null,
			});
			// Fetch full user detail before opening editor to keep list payload lightweight
			fetch(`/users/by-id/${editingUser.id}`)
				.then((fullUser: User) => {
					if (requestId !== editingUserFetchSequence) return;
					set({ editingUser: fullUser });
				})
				.catch(() => {
					if (requestId === editingUserFetchSequence) {
						set({ editingUser: null, editingUserInitialTab: null });
					}
				});
		},
		onFilterChange: (filters) => {
			set({
				filters: {
					...get().filters,
					...filters,
				},
			});
			get().refetchUsers(true);
		},
		setQRCode: (
			QRcodeLinks,
			qrCodeUsername = null,
			qrCodeInitialTab = null,
		) => {
			set({
				QRcodeLinks,
				qrCodeUsername: QRcodeLinks === null ? null : qrCodeUsername,
				qrCodeInitialTab: QRcodeLinks === null ? null : qrCodeInitialTab,
			});
		},
		deleteUser: (user: UserListItem) => {
			set({ editingUser: null });
			return fetch(`/users/by-id/${user.id}`, { method: "DELETE" }).then(() => {
				get().refetchUsers(true);
				queryClient.invalidateQueries({ queryKey: StatisticsQueryKey });
			});
		},
		createUser: (body: UserCreate) => {
			return fetch(`/user`, { method: "POST", body }).then(() => {
				set({ editingUser: null });
				get().refetchUsers(true);
				queryClient.invalidateQueries({ queryKey: StatisticsQueryKey });
			});
		},
		createUserWithService: (body: UserCreateWithService) => {
			return fetch<User>(`/v2/users`, { method: "POST", body }).then((user) => {
				set({ editingUser: null });
				get().refetchUsers(true);
				queryClient.invalidateQueries({ queryKey: StatisticsQueryKey });
				return user;
			});
		},
		editUser: (userId: number, body: Partial<UserCreate>) => {
			return fetch(`/users/by-id/${userId}`, { method: "PUT", body }).then(
				() => {
					get().onEditingUser(null);
					get().refetchUsers(true);
				},
			);
		},
		fetchUserUsage: (body: UserListItem, query: FilterUsageType) => {
			const sanitizedQuery = Object.fromEntries(
				Object.entries(query).filter(([, value]) => Boolean(value)),
			);
			return fetch(`/users/by-id/${body.id}/usage`, {
				method: "GET",
				query: sanitizedQuery,
			});
		},
		onEditingNodes: (isEditingNodes: boolean) => {
			set({ isEditingNodes });
		},
		setSubLink: (subscribeUrl) => {
			set({ subscribeUrl });
		},
		resetDataUsage: (user) => {
			return fetch(`/users/by-id/${user.id}/reset`, { method: "POST" }).then(
				() => {
					set({ resetUsageUser: null });
					get().refetchUsers(true);
				},
			);
		},
		revokeSubscription: (user) => {
			return fetch(`/users/by-id/${user.id}/revoke_sub`, {
				method: "POST",
			}).then((updatedUser) => {
				set((state) => ({
					revokeSubscriptionUser: null,
					editingUser: state.editingUser ? updatedUser : null,
				}));
				get().refetchUsers(true);
			});
		},
		performBulkUserAction: (payload) => {
			return fetch(`/users/actions`, { method: "POST", body: payload }).then(
				(response) => {
					get().refetchUsers(true);
					queryClient.invalidateQueries({ queryKey: StatisticsQueryKey });
					return response;
				},
			);
		},
		onEditingCore: (isEditingCore) => set({ isEditingCore }),
	})),
);
