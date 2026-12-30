import { useDashboard } from "contexts/DashboardContext";
import { useCallback } from "react";
import { fetch as apiFetch } from "service/http";
import type { User, UserListItem } from "types/User";
import { generateUserLinks } from "utils/userLinks";
import { formatUserDialogLink } from "./userDialog.helpers";

export const useUserDialogLinks = () => {
	const linkTemplates = useDashboard((state) => state.linkTemplates);
	const setQRCode = useDashboard((state) => state.setQRCode);
	const setSubLink = useDashboard((state) => state.setSubLink);

	const fetchUserForQr = useCallback(async (username: string) => {
		try {
			return await apiFetch<User>(`/user/${encodeURIComponent(username)}`);
		} catch {
			return null;
		}
	}, []);

	const openUserQrDialog = useCallback(
		(user: User | UserListItem | null | undefined) => {
			if (!user) return;
			const currentLinkTemplates =
				useDashboard.getState().linkTemplates ?? linkTemplates;
			const configLinks = generateUserLinks(user, currentLinkTemplates, {
				includeInactive: true,
			});
			const subscriptionLink =
				formatUserDialogLink((user as User).subscription_url) ||
				formatUserDialogLink((user as User).key_subscription_url) ||
				formatUserDialogLink(
					Object.values((user as User).subscription_urls ?? {})[0],
				);
			if (!configLinks.length && !subscriptionLink) return;
			setQRCode(configLinks, user.username);
			setSubLink(subscriptionLink || null);
		},
		[linkTemplates, setQRCode, setSubLink],
	);

	return {
		fetchUserForQr,
		openUserQrDialog,
	};
};
