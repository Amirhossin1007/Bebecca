import { useDashboard } from "contexts/DashboardContext";
import { useCallback, useEffect, useRef, useState } from "react";
import { fetch } from "service/http";
import {
	getUsersAutoRefreshInterval,
	setUsersAutoRefreshInterval,
} from "utils/userPreferenceStorage";

type OnlineUsersResponse =
	| string[]
	| {
			users: string[];
			speeds: Record<string, { upload_speed: number; download_speed: number }>;
	  };

type LiveUserStatsMap = ReturnType<typeof useDashboard.getState>["liveUserStats"];

type UseOnlineUsersPollingOptions = {
	disabled: boolean;
};

export const USERS_BACKGROUND_REFRESH_MIN_MS = 15_000;

export const hasOpenUserModal = (
	state: ReturnType<typeof useDashboard.getState>,
) =>
	state.isCreatingNewUser ||
	Boolean(state.editingUser) ||
	state.quickEditUser !== null ||
	state.QRcodeLinks !== null ||
	state.resetUsageUser !== null ||
	state.revokeSubscriptionUser !== null;

export const hasActiveUserOverlay = (
	state: ReturnType<typeof useDashboard.getState>,
) =>
	hasOpenUserModal(state) ||
	(typeof document !== "undefined" &&
		Boolean(
			document.querySelector(
				'[data-slot="dropdown-menu-content"][data-state="open"], [data-slot="context-menu-content"][data-state="open"], [data-slot="popover-content"][data-state="open"], [role="dialog"][data-state="open"], [role="alertdialog"][data-state="open"]',
			),
		));

export const buildNextLiveUserStats = (
	current: LiveUserStatsMap,
	users: { username: string }[],
	online: Set<string>,
	speeds: Record<string, { upload_speed: number; download_speed: number }>,
): LiveUserStatsMap | null => {
	const nextStats: LiveUserStatsMap = {};
	let changed = Object.keys(current).length !== users.length;

	for (const user of users) {
		const speed = speeds[user.username];
		const is_online = online.has(user.username);
		const upload_speed = speed?.upload_speed ?? 0;
		const download_speed = speed?.download_speed ?? 0;
		const previous = current[user.username];

		if (
			previous &&
			previous.is_online === is_online &&
			previous.upload_speed === upload_speed &&
			previous.download_speed === download_speed
		) {
			nextStats[user.username] = previous;
		} else {
			changed = true;
			nextStats[user.username] = {
				is_online,
				upload_speed,
				download_speed,
			};
		}
	}

	return changed ? nextStats : null;
};

export const shouldTriggerBackgroundUsersRefresh = (
	lastUsersFetchAt: number | null,
	autoRefreshInterval: number,
	now = Date.now(),
) => {
	if (!autoRefreshInterval) return false;
	const minCadence = Math.max(
		autoRefreshInterval,
		USERS_BACKGROUND_REFRESH_MIN_MS,
	);
	return now - (lastUsersFetchAt ?? 0) >= minCadence;
};

export const useOnlineUsersPolling = ({
	disabled,
}: UseOnlineUsersPollingOptions) => {
	const [autoRefreshInterval, setAutoRefreshIntervalState] = useState<number>(
		() => getUsersAutoRefreshInterval(),
	);
	const topSpeedUsernameRef = useRef<string | undefined>(undefined);
	const onlineRefreshInFlightRef = useRef(false);
	const disabledRef = useRef(disabled);
	disabledRef.current = disabled;

	const setAutoRefreshInterval = useCallback((interval: number) => {
		setUsersAutoRefreshInterval(interval);
		setAutoRefreshIntervalState(getUsersAutoRefreshInterval());
	}, []);

	const refreshOnlineUsers = useCallback(async () => {
		const dashboard = useDashboard.getState();
		if (
			disabledRef.current ||
			onlineRefreshInFlightRef.current ||
			(typeof document !== "undefined" &&
				document.visibilityState === "hidden") ||
			(typeof navigator !== "undefined" && !navigator.onLine) ||
			hasOpenUserModal(dashboard)
		) {
			return;
		}
		const needsGlobalSpeeds =
			dashboard.filters.advancedFilters?.includes("top_speed");
		const visibleUsernames = dashboard.users.users.map(
			(user) => user.username,
		);
		if (!needsGlobalSpeeds && visibleUsernames.length === 0) return;

		onlineRefreshInFlightRef.current = true;
		try {
			const response = await fetch<OnlineUsersResponse>("/users/onlines", {
				query: {
					details: true,
					usernames: needsGlobalSpeeds ? undefined : visibleUsernames.join(","),
				},
			});
			const usernames = Array.isArray(response) ? response : response.users;
			const speeds = Array.isArray(response) ? {} : response.speeds;
			const online = new Set(usernames);
			let topSpeedUsername = "";
			let topSpeed = 0;

			for (const [username, speed] of Object.entries(speeds)) {
				const total = (speed.upload_speed ?? 0) + (speed.download_speed ?? 0);
				if (total > topSpeed) {
					topSpeed = total;
					topSpeedUsername = username;
				}
			}

			const previousTopSpeedUsername = topSpeedUsernameRef.current;
			topSpeedUsernameRef.current = topSpeedUsername;

			useDashboard.setState((state) => {
				const nextStats = buildNextLiveUserStats(
					state.liveUserStats,
					state.users.users,
					online,
					speeds,
				);
				return nextStats ? { liveUserStats: nextStats } : state;
			});

			const state = useDashboard.getState();
			if (
				previousTopSpeedUsername !== undefined &&
				previousTopSpeedUsername !== topSpeedUsername &&
				state.filters.advancedFilters?.includes("top_speed") &&
				!state.loading &&
				!hasActiveUserOverlay(state)
			) {
				void state.refetchUsers(true, { silent: true });
			}
		} catch {
			return;
		} finally {
			onlineRefreshInFlightRef.current = false;
		}
	}, []);

	const refreshUsersSilentlyIfDue = useCallback((interval: number) => {
		const state = useDashboard.getState();
		if (
			disabledRef.current ||
			state.loading ||
			hasActiveUserOverlay(state) ||
			(typeof document !== "undefined" &&
				document.visibilityState === "hidden") ||
			(typeof navigator !== "undefined" && !navigator.onLine)
		) {
			return;
		}
		if (shouldTriggerBackgroundUsersRefresh(state.lastUsersFetchAt, interval)) {
			void state.refetchUsers(true, { silent: true });
		}
	}, []);

	useEffect(() => {
		if (disabled) return;
		useDashboard.getState().refetchUsers(true);
	}, [disabled]);

	useEffect(() => {
		if (disabled) return;
		let previousUsers = useDashboard.getState().users.users;
		if (previousUsers.length > 0) {
			void refreshOnlineUsers();
		}
		return useDashboard.subscribe((state) => {
			if (state.users.users === previousUsers) return;
			previousUsers = state.users.users;
			if (previousUsers.length > 0) {
				void refreshOnlineUsers();
			}
		});
	}, [disabled, refreshOnlineUsers]);

	useEffect(() => {
		if (disabled || !autoRefreshInterval) return;
		void refreshOnlineUsers();
		const timer = window.setInterval(() => {
			void refreshOnlineUsers();
			refreshUsersSilentlyIfDue(autoRefreshInterval);
		}, autoRefreshInterval);
		return () => window.clearInterval(timer);
	}, [
		autoRefreshInterval,
		disabled,
		refreshOnlineUsers,
		refreshUsersSilentlyIfDue,
	]);

	useEffect(() => {
		if (disabled || !autoRefreshInterval) return;
		const refreshWhenActive = () => {
			if (document.visibilityState === "visible" && navigator.onLine) {
				void refreshOnlineUsers();
				refreshUsersSilentlyIfDue(autoRefreshInterval);
			}
		};
		document.addEventListener("visibilitychange", refreshWhenActive);
		window.addEventListener("online", refreshWhenActive);
		return () => {
			document.removeEventListener("visibilitychange", refreshWhenActive);
			window.removeEventListener("online", refreshWhenActive);
		};
	}, [
		autoRefreshInterval,
		disabled,
		refreshOnlineUsers,
		refreshUsersSilentlyIfDue,
	]);

	return {
		autoRefreshInterval,
		setAutoRefreshInterval,
		refreshOnlineUsers,
	};
};
