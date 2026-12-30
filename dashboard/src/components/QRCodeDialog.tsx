import { Button } from "components/ui/button";
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogHeader,
	DialogTitle,
} from "components/ui/dialog";
import { toast } from "components/ui/sonner";
import { Tabs, TabsList, TabsTrigger } from "components/ui/tabs";
import { useBreakpointValue } from "hooks/useBreakpointValue";
import { cn } from "lib/cn";
import { Check, Copy, Link2, QrCode, X } from "lucide-react";
import { QRCodeCanvas } from "qrcode.react";
import { type FC, useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import {
	type AdminSubscriptionInfo,
	fetchAdminSubscriptionInfo,
	formatAbsoluteLink,
} from "service/userSubscription";
import { copyTextToClipboard } from "utils/clipboard";
import { useDashboard } from "../contexts/DashboardContext";
import {
	ConfigsHubTab,
	DirectConnectionTab,
	VpnProfilesTab,
} from "./users/dialog/QrHubSections";

type HubTabId = "subscription" | "configs" | "vpn" | "direct";

type SubscriptionOption = {
	key: string;
	label: string;
	url: string;
};

export const QRCodeDialog: FC = () => {
	const { t, i18n } = useTranslation();
	const isRTL = i18n.dir(i18n.language) === "rtl";
	const QRcodeLinks = useDashboard((state) => state.QRcodeLinks);
	const qrCodeUsername = useDashboard((state) => state.qrCodeUsername);
	const qrCodeInitialTab = useDashboard((state) => state.qrCodeInitialTab);
	const setQRCode = useDashboard((state) => state.setQRCode);
	const setSubLink = useDashboard((state) => state.setSubLink);
	const subscribeUrl = useDashboard((state) => state.subscribeUrl);
	const qrSize = useBreakpointValue({ base: 196, sm: 220 }) ?? 196;

	const [subInfo, setSubInfo] = useState<AdminSubscriptionInfo | null>(null);
	const [selectedTab, setSelectedTab] = useState<HubTabId>(
		() => qrCodeInitialTab ?? (subscribeUrl ? "subscription" : "configs"),
	);
	const [selectedSubKey, setSelectedSubKey] = useState<string>("");
	const [copiedText, setCopiedText] = useState(false);
	const [copiedImage, setCopiedImage] = useState(false);
	const qrButtonRef = useRef<HTMLButtonElement>(null);

	useEffect(() => {
		if (!qrCodeUsername) {
			setSubInfo(null);
			return undefined;
		}
		if (qrCodeInitialTab) {
			setSelectedTab(qrCodeInitialTab);
		}
		let active = true;
		fetchAdminSubscriptionInfo(qrCodeUsername)
			.then((data) => {
				if (active) setSubInfo(data);
			})
			.catch(() => {
				if (active) setSubInfo(null);
			});
		return () => {
			active = false;
		};
	}, [qrCodeInitialTab, qrCodeUsername]);

	useEffect(() => {
		if (!copiedText) return undefined;
		const timer = window.setTimeout(() => setCopiedText(false), 1600);
		return () => window.clearTimeout(timer);
	}, [copiedText]);

	useEffect(() => {
		if (!copiedImage) return undefined;
		const timer = window.setTimeout(() => setCopiedImage(false), 2000);
		return () => window.clearTimeout(timer);
	}, [copiedImage]);

	const subscriptionOptions = useMemo<SubscriptionOption[]>(() => {
		const map = new Map<string, SubscriptionOption>();
		const labelFor = (rawKey: string) => {
			const [base, variant] = rawKey.split("@", 2);
			const baseLabel =
				base === "username-key"
					? t("userDialog.links.subscriptionUsernameKey")
					: base === "key"
						? t("userDialog.links.subscriptionKey")
						: base === "key-username"
							? t("userDialog.links.subscriptionKeyUsername")
							: base === "token"
								? t("userDialog.links.subscriptionToken")
								: base;
			return variant ? `${baseLabel} (${variant})` : baseLabel;
		};
		const urls = subInfo?.user?.subscription_urls ?? {};
		for (const [k, v] of Object.entries(urls)) {
			const abs = formatAbsoluteLink(v);
			if (abs) {
				map.set(k, { key: k, label: labelFor(k), url: abs });
			}
		}
		const primary =
			formatAbsoluteLink(subInfo?.user?.subscription_url) ||
			formatAbsoluteLink(subscribeUrl);
		if (primary && map.size === 0) {
			map.set("primary", {
				key: "primary",
				label: t("userDialog.links.subscription"),
				url: primary,
			});
		}
		const keySub = formatAbsoluteLink(subInfo?.user?.key_subscription_url);
		if (
			keySub &&
			!Array.from(map.values()).some((item) => item.url === keySub)
		) {
			map.set("key-url", {
				key: "key-url",
				label: t("usersTable.keySubscriptionUrl"),
				url: keySub,
			});
		}
		return Array.from(map.values());
	}, [subInfo, subscribeUrl, t]);

	const activeSubOption =
		subscriptionOptions.find((item) => item.key === selectedSubKey) ??
		subscriptionOptions[0] ??
		null;

	const fallbackLinks = useMemo(() => {
		const serverLinks = subInfo?.user?.links ?? [];
		if (serverLinks.length > 0) return serverLinks;
		return QRcodeLinks ?? [];
	}, [QRcodeLinks, subInfo]);

	const hasSubscription = subscriptionOptions.length > 0;
	const hasConfigs =
		fallbackLinks.length > 0 ||
		Boolean(subInfo && subInfo.available_formats.length > 0);
	const hasVpnProfiles = Boolean(
		subInfo &&
			((subInfo.openvpn?.profiles?.length ?? 0) > 0 ||
				(subInfo.wireguard?.profiles?.length ?? 0) > 0 ||
				(subInfo.amneziawg?.profiles?.length ?? 0) > 0),
	);
	const hasDirect = Boolean(
		subInfo &&
			((subInfo.l2tp?.length ?? 0) > 0 ||
				(subInfo.pptp?.length ?? 0) > 0 ||
				(subInfo.ikev2?.length ?? 0) > 0 ||
				(subInfo.anyconnect?.length ?? 0) > 0 ||
				(subInfo.sstp?.length ?? 0) > 0 ||
				(subInfo.gre?.length ?? 0) > 0),
	);

	const availableTabs = useMemo<Array<{ id: HubTabId; label: string }>>(() => {
		const tabs: Array<{ id: HubTabId; label: string }> = [];
		if (hasSubscription) {
			tabs.push({
				id: "subscription",
				label: t("userDialog.links.subscription"),
			});
		}
		if (hasConfigs) {
			tabs.push({ id: "configs", label: t("qrHub.tabs.configs") });
		}
		if (hasVpnProfiles) {
			tabs.push({ id: "vpn", label: t("qrHub.tabs.vpn") });
		}
		if (hasDirect) {
			tabs.push({ id: "direct", label: t("qrHub.tabs.direct") });
		}
		return tabs;
	}, [hasConfigs, hasDirect, hasSubscription, hasVpnProfiles, t]);

	const effectiveTab: HubTabId = availableTabs.some(
		(tab) => tab.id === selectedTab,
	)
		? selectedTab
		: (availableTabs[0]?.id ?? "subscription");

	const onClose = () => {
		setQRCode(null);
		setSubLink(null);
	};

	const copySubUrl = () => {
		if (!activeSubOption?.url) return;
		void copyTextToClipboard(activeSubOption.url)
			.then(() => {
				setCopiedText(true);
				toast.success(t("usersTable.subscriptionCopied"), { duration: 1600 });
			})
			.catch(() => toast.error(t("usersTable.copyFailed"), { duration: 1800 }));
	};

	const copyQrImage = async () => {
		const canvas = qrButtonRef.current?.querySelector("canvas");
		if (!canvas || !navigator.clipboard?.write) {
			copySubUrl();
			return;
		}
		const blob = await new Promise<Blob | null>((resolve) =>
			canvas.toBlob(resolve, "image/png"),
		);
		if (!blob) {
			copySubUrl();
			return;
		}
		await navigator.clipboard
			.write([new ClipboardItem({ "image/png": blob })])
			.then(() => {
				setCopiedImage(true);
				toast.success(t("usersTable.qrCopied"), { duration: 1600 });
			})
			.catch(() => toast.error(t("usersTable.copyFailed"), { duration: 1800 }));
	};

	return (
		<Dialog
			open
			onOpenChange={(open) => {
				if (!open) onClose();
			}}
		>
			<DialogContent
				dir={isRTL ? "rtl" : "ltr"}
				showCloseButton={false}
				className="flex max-h-[min(680px,calc(100dvh-2rem))] w-[calc(100vw-1.5rem)] flex-col gap-0 overflow-hidden rounded-[20px] border border-panel-border bg-panel-surface p-0 text-panel-text shadow-[0_24px_64px_-12px_rgba(0,0,0,0.48)] sm:w-full sm:max-w-[540px]"
			>
				<DialogHeader className="flex flex-row items-center justify-between gap-3 border-b border-panel-border/70 px-5 py-3.5 text-start">
					<div className="flex min-w-0 items-center gap-2.5">
						<div className="flex size-8 shrink-0 items-center justify-center rounded-[10px] bg-panel-accent/12 text-panel-accent">
							<QrCode aria-hidden="true" className="size-4" />
						</div>
						<div className="min-w-0">
							<DialogTitle className="truncate text-[15px] font-bold text-panel-text">
								{t("qrcodeDialog.title")}
							</DialogTitle>
							{qrCodeUsername ? (
								<DialogDescription className="truncate text-start text-xs text-panel-text-muted">
									<span
										dir="ltr"
										className="inline-block [unicode-bidi:isolate]"
									>
										{qrCodeUsername}
									</span>
								</DialogDescription>
							) : (
								<DialogDescription className="sr-only">
									{t("qrcodeDialog.clickToCopy")}
								</DialogDescription>
							)}
						</div>
					</div>
					<Button
						type="button"
						variant="ghost"
						size="icon-sm"
						onClick={onClose}
						aria-label={t("close")}
						className="size-8 shrink-0 rounded-[10px] text-panel-text-muted min-[769px]:hover:bg-panel-elevated min-[769px]:hover:text-panel-text max-md:size-11"
					>
						<X aria-hidden="true" className="size-4" />
					</Button>
				</DialogHeader>

				{availableTabs.length > 1 ? (
					<div className="border-b border-panel-border/60 px-5 py-2.5">
						<Tabs
							dir={isRTL ? "rtl" : "ltr"}
							value={effectiveTab}
							onValueChange={(next) => setSelectedTab(next as HubTabId)}
							className="w-full"
						>
							<TabsList className="w-full overflow-x-auto rounded-[12px] bg-panel-elevated/65 p-1">
								{availableTabs.map((tab) => (
									<TabsTrigger
										key={tab.id}
										value={tab.id}
										className="flex-1 whitespace-nowrap rounded-[9px] px-2.5 text-xs font-semibold max-md:min-h-10 sm:text-[13px]"
									>
										{tab.label}
									</TabsTrigger>
								))}
							</TabsList>
						</Tabs>
					</div>
				) : null}

				<div className="min-h-0 flex-1 overflow-y-auto overscroll-contain px-5 py-4">
					{availableTabs.length === 0 ? (
						<p className="py-8 text-center text-sm text-panel-text-muted">
							{t("userDialog.links.noConfigs")}
						</p>
					) : effectiveTab === "subscription" && activeSubOption ? (
						<div className="flex flex-col items-center gap-3.5">
							{subscriptionOptions.length > 1 ? (
								<div className="flex w-full flex-wrap justify-center gap-1.5">
									{subscriptionOptions.map((option) => {
										const active = option.key === activeSubOption.key;
										return (
											<button
												key={option.key}
												type="button"
												onClick={() => setSelectedSubKey(option.key)}
												className={cn(
													"inline-flex h-8 cursor-pointer items-center gap-1 rounded-[10px] border px-2.5 text-xs font-medium transition-[background-color,border-color,color] duration-150 max-md:min-h-11",
													active
														? "border-panel-accent bg-panel-accent/12 text-panel-accent"
														: "border-panel-border/80 bg-panel-surface text-panel-text-secondary min-[769px]:hover:bg-panel-elevated min-[769px]:hover:text-panel-text",
												)}
											>
												<Link2 aria-hidden="true" className="size-3 shrink-0" />
												<span className="truncate">{option.label}</span>
											</button>
										);
									})}
								</div>
							) : null}

							<button
								ref={qrButtonRef}
								type="button"
								aria-label={t("a11y.copySubscriptionLink")}
								title={t("qrcodeDialog.clickToCopy")}
								onClick={() => void copyQrImage()}
								className={cn(
									"relative cursor-pointer touch-manipulation rounded-[18px] bg-white p-3.5 shadow-sm transition-[transform,box-shadow] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] active:scale-[0.98] focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-panel-accent",
									copiedImage
										? "ring-2 ring-green-600/80 shadow-[0_8px_24px_-6px_rgba(22,163,74,0.28)]"
										: "ring-1 ring-black/10 min-[769px]:hover:ring-black/20",
								)}
							>
								<QRCodeCanvas
									value={activeSubOption.url}
									size={qrSize}
									level="M"
									includeMargin={false}
								/>
								{copiedImage ? (
									<span className="pointer-events-none absolute inset-x-3 bottom-2.5 flex items-center justify-center">
										<span className="inline-flex items-center gap-1 rounded-full bg-green-600 px-2.5 py-1 text-[11px] font-semibold text-white shadow-md">
											<Check aria-hidden="true" className="size-3 shrink-0" />
											<span>{t("usersTable.qrImageCopied")}</span>
										</span>
									</span>
								) : null}
							</button>

							<div className="flex w-full min-w-0 items-center gap-2 rounded-[12px] border border-panel-border/85 bg-panel-elevated/45 p-1.5 ps-3">
								<p
									dir="ltr"
									title={activeSubOption.url}
									className="min-w-0 flex-1 truncate text-xs text-panel-text-muted rb-tabular [unicode-bidi:isolate]"
								>
									{activeSubOption.url}
								</p>
								<Button
									type="button"
									variant="outline"
									size="sm"
									onClick={copySubUrl}
									className={cn(
										"h-8 shrink-0 gap-1.5 rounded-[9px] px-3 text-xs font-semibold max-md:min-h-11",
										copiedText
											? "border-green-600/40 bg-green-600/12 text-green-700 dark:border-panel-success/45 dark:bg-panel-success/16 dark:text-panel-success"
											: "border-panel-border/80 bg-panel-surface text-panel-text-secondary min-[769px]:hover:bg-panel-elevated min-[769px]:hover:text-panel-text",
									)}
								>
									{copiedText ? (
										<Check aria-hidden="true" className="size-3.5 shrink-0" />
									) : (
										<Copy aria-hidden="true" className="size-3.5 shrink-0" />
									)}
									<span>{copiedText ? t("copied") : t("copy")}</span>
								</Button>
							</div>
						</div>
					) : effectiveTab === "configs" ? (
						<ConfigsHubTab
							username={qrCodeUsername}
							fallbackLinks={fallbackLinks}
							availableFormats={subInfo?.available_formats ?? null}
							qrSize={qrSize}
						/>
					) : effectiveTab === "vpn" && subInfo ? (
						<VpnProfilesTab info={subInfo} qrSize={qrSize} />
					) : effectiveTab === "direct" && subInfo ? (
						<DirectConnectionTab info={subInfo} />
					) : null}
				</div>
			</DialogContent>
		</Dialog>
	);
};
