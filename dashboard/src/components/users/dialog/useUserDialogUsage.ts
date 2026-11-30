import { createUsageConfig } from "components/UsageFilter";
import { type FilterUsageType, useDashboard } from "contexts/DashboardContext";
import dayjs from "dayjs";
import { useColorMode } from "lib/color-mode";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import type { User, UserListItem } from "types/User";
import { generateDistinctColors } from "utils/color";
import type { TabValue } from "./userDialog.types";

type UsageNodeSlice = {
	nodeName: string;
	bytes: number;
};

export type UserUsageNodeRow = UsageNodeSlice & {
	color: string;
	percent: number;
};

type UseUserDialogUsageOptions = {
	editingUser: User | null;
	isEditing: boolean;
	canViewTraffic: boolean;
	editingUserInitialTab: number | null;
};

export const useUserDialogUsage = ({
	editingUser,
	isEditing,
	canViewTraffic,
	editingUserInitialTab,
}: UseUserDialogUsageOptions) => {
	const { t } = useTranslation();
	const { colorMode } = useColorMode();
	const fetchUserUsage = useDashboard((state) => state.fetchUserUsage);

	const [tab, setTab] = useState<TabValue>("details");
	const [usageFilter, setUsageFilter] = useState("1m");
	const [usageFetched, setUsageFetched] = useState(false);
	const [usageLoading, setUsageLoading] = useState(false);
	const [slices, setSlices] = useState<UsageNodeSlice[]>([]);
	const usageFetchSequence = useRef(0);

	const fetchUsageWithFilter = useCallback(
		(query: FilterUsageType) => {
			if (!editingUser) return;
			const requestId = ++usageFetchSequence.current;
			setUsageLoading(true);
			fetchUserUsage(editingUser as unknown as UserListItem, query)
				.then((data) => {
					if (requestId !== usageFetchSequence.current) return;
					const usages = (
						data as unknown as {
							usages?: Record<
								string,
								{ used_traffic: number; node_name: string }
							>;
						}
					)?.usages;
					const nextSlices: UsageNodeSlice[] = [];
					for (const key in usages) {
						const usedTraffic = Number(usages[key]?.used_traffic ?? 0);
						if (!usedTraffic || usedTraffic <= 0) {
							continue;
						}
						nextSlices.push({
							nodeName: usages[key].node_name || key,
							bytes: usedTraffic,
						});
					}
					nextSlices.sort((a, b) => b.bytes - a.bytes);
					setSlices(nextSlices);
				})
				.catch(() => {
					if (requestId === usageFetchSequence.current) {
						setSlices([]);
					}
				})
				.finally(() => {
					if (requestId === usageFetchSequence.current) {
						setUsageLoading(false);
					}
				});
		},
		[editingUser, fetchUserUsage],
	);

	useEffect(() => {
		if (
			!isEditing ||
			!canViewTraffic ||
			editingUserInitialTab !== 1 ||
			usageFetched
		) {
			return;
		}
		setUsageFetched(true);
		setTab("usage");
		fetchUsageWithFilter({
			start: dayjs().utc().subtract(30, "day").format("YYYY-MM-DDTHH:mm:ss"),
		});
	}, [
		isEditing,
		canViewTraffic,
		editingUserInitialTab,
		usageFetched,
		fetchUsageWithFilter,
	]);

	const handleTabChange = (value: string) => {
		const next = value as TabValue;
		setTab(next);
		if (next === "usage" && isEditing && !usageFetched) {
			setUsageFetched(true);
			fetchUsageWithFilter({
				start: dayjs().utc().subtract(30, "day").format("YYYY-MM-DDTHH:mm:ss"),
			});
		}
	};

	const totalUsageBytes = useMemo(
		() => slices.reduce((sum, item) => sum + item.bytes, 0),
		[slices],
	);

	const usageNodes = useMemo<UserUsageNodeRow[]>(() => {
		if (slices.length === 0) return [];
		const palette = generateDistinctColors(slices.length);
		const total = Math.max(totalUsageBytes, 1);
		return slices.map((item, index) => ({
			...item,
			color: palette[index] ?? "#3b82f6",
			percent: (item.bytes / total) * 100,
		}));
	}, [slices, totalUsageBytes]);

	const usage = useMemo(
		() =>
			createUsageConfig(
				colorMode,
				t("userDialog.total"),
				slices.map((item) => item.bytes),
				slices.map((item) => item.nodeName),
			),
		[colorMode, slices, t],
	);

	return {
		tab,
		usageFilter,
		setUsageFilter,
		usage,
		usageNodes,
		totalUsageBytes,
		usageLoading,
		fetchUsageWithFilter,
		handleTabChange,
	};
};
