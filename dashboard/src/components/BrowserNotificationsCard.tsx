import { Button } from "components/ui/button";
import { toast } from "components/ui/sonner";
import { BellRing, Download } from "lucide-react";
import { useCallback, useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import {
	currentPermission,
	disablePush,
	enablePush,
	getBrowserSubscription,
	isIosDevice,
	isStandalone,
	pushSupported,
	syncPushSubscription,
} from "service/pushNotifications";
import {
	clearInstallPrompt,
	getInstallPrompt,
	subscribeInstallPrompt,
} from "utils/dashboardBase";

const PUSH_SYNC_SESSION_KEY = "rb-push-synced-endpoint";

const normalizePushLang = (language: string) => {
	const value = language.toLowerCase();
	if (value.startsWith("fa")) return "fa";
	if (value.startsWith("ru")) return "ru";
	if (value.startsWith("zh")) return "zh";
	return "en";
};

export const BrowserNotificationsCard = () => {
	const { t, i18n } = useTranslation();
	const pushLang = normalizePushLang(i18n.language);
	const [permission, setPermission] = useState(currentPermission());
	const [subscribed, setSubscribed] = useState(false);
	const [busy, setBusy] = useState(false);
	const [installable, setInstallable] = useState(Boolean(getInstallPrompt()));

	useEffect(
		() =>
			subscribeInstallPrompt(() => setInstallable(Boolean(getInstallPrompt()))),
		[],
	);

	const refresh = useCallback(
		async (forceSync = false) => {
			setPermission(currentPermission());
			if (!pushSupported()) return;
			try {
				const existing = await getBrowserSubscription();
				if (Notification.permission === "granted" && existing) {
					const marker = `${existing.endpoint}|${pushLang}`;
					const synced = window.sessionStorage.getItem(PUSH_SYNC_SESSION_KEY);
					if (forceSync || synced !== marker) {
						await syncPushSubscription(pushLang);
						window.sessionStorage.setItem(PUSH_SYNC_SESSION_KEY, marker);
					}
				}
				setSubscribed(Boolean(existing));
			} catch {
				setSubscribed(false);
			}
		},
		[pushLang],
	);

	useEffect(() => {
		void refresh(false);
	}, [refresh]);

	const toggle = async () => {
		setBusy(true);
		try {
			if (subscribed) {
				await disablePush();
				window.sessionStorage.removeItem(PUSH_SYNC_SESSION_KEY);
			} else {
				const enabled = await enablePush(pushLang);
				if (enabled) {
					const current = await getBrowserSubscription();
					if (current) {
						window.sessionStorage.setItem(
							PUSH_SYNC_SESSION_KEY,
							`${current.endpoint}|${pushLang}`,
						);
					}
				}
			}
		} catch {
			toast.error(t("notifications.push.failed"));
		} finally {
			await refresh(false);
			setBusy(false);
		}
	};

	const install = async () => {
		const prompt = getInstallPrompt();
		if (!prompt) return;
		await prompt.prompt();
		clearInstallPrompt();
	};

	const supported = pushSupported();
	const needsInstall = !supported && isIosDevice() && !isStandalone();
	let status = t("notifications.push.description");
	if (!supported) {
		status = needsInstall
			? t("notifications.push.iosInstall")
			: t("notifications.push.unsupported");
	} else if (permission === "denied") {
		status = t("notifications.push.denied");
	} else if (subscribed) {
		status = t("notifications.push.enabled");
	}

	return (
		<div
			className="flex flex-col gap-2.5 rounded-[16px] border border-panel-border! bg-panel-surface p-4 text-panel-text"
			data-testid="browser-notifications"
		>
			<div className="flex flex-row flex-wrap items-center justify-between gap-2.5">
				<div className="flex min-w-0 items-center gap-2.5">
					<span className="flex size-8 shrink-0 items-center justify-center rounded-[10px] bg-panel-elevated text-panel-text-secondary">
						<BellRing className="size-4" strokeWidth={1.75} />
					</span>
					<p className="truncate text-[14px] font-bold tracking-[-0.01em] text-panel-text">
						{t("notifications.push.title")}
					</p>
				</div>
				<div className="flex flex-row items-center gap-2">
					{installable && !isStandalone() && (
						<Button
							variant="outline"
							size="sm"
							onClick={install}
							className="h-8 rounded-[10px] border-panel-border! text-xs font-semibold"
						>
							<Download className="size-3.5" />
							<span>{t("notifications.push.install")}</span>
						</Button>
					)}
					{supported && permission !== "denied" && (
						<Button
							size="sm"
							variant={subscribed ? "outline" : "default"}
							loading={busy}
							onClick={toggle}
							className="h-8 rounded-[10px] text-xs font-semibold"
						>
							<BellRing className="size-3.5" />
							<span>
								{subscribed
									? t("notifications.push.disable")
									: t("notifications.push.enable")}
							</span>
						</Button>
					)}
				</div>
			</div>
			<p className="text-[12.5px] leading-relaxed text-panel-text-secondary">
				{status}
			</p>
		</div>
	);
};
