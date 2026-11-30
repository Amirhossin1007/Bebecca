import { AppleEmojiText } from "components/common/AppleEmojiText";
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
import {
	Check,
	ChevronLeft,
	ChevronRight,
	Copy,
	QrCode,
	X,
} from "lucide-react";
import { QRCodeCanvas } from "qrcode.react";
import { type FC, useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { getSwipeTargetIndex } from "utils/carousel";
import { copyTextToClipboard } from "utils/clipboard";
import { getConfigLabelFromLink } from "utils/configLabel";
import { useDashboard } from "../contexts/DashboardContext";

type QRCopyPanelProps = {
	value: string;
	size: number;
	label: string;
	copiedToastMessage: string;
	onSwipe?: (delta: number) => void;
};

const QRCopyPanel = ({
	value,
	size,
	label,
	copiedToastMessage,
	onSwipe,
}: QRCopyPanelProps) => {
	const { t } = useTranslation();
	const [copiedValue, setCopiedValue] = useState<string | null>(null);
	const copied = copiedValue === value;
	const qrRef = useRef<HTMLButtonElement>(null);
	const touchStartX = useRef<number | null>(null);
	const swiped = useRef(false);

	useEffect(() => {
		if (!copiedValue) return undefined;
		const timer = window.setTimeout(() => setCopiedValue(null), 1800);
		return () => window.clearTimeout(timer);
	}, [copiedValue]);

	const copyText = () =>
		copyTextToClipboard(value)
			.then(() => {
				setCopiedValue(value);
				toast.success(copiedToastMessage, { duration: 1800 });
			})
			.catch(() =>
				toast.error(t("usersTable.copyFailed"), { duration: 1800 }),
			);

	const copyQrImage = async () => {
		const canvas = qrRef.current?.querySelector("canvas");
		if (!canvas || !navigator.clipboard?.write) return copyText();
		const blob = await new Promise<Blob | null>((resolve) =>
			canvas.toBlob(resolve, "image/png"),
		);
		if (!blob) return copyText();
		await navigator.clipboard
			.write([new ClipboardItem({ "image/png": blob })])
			.then(() => {
				setCopiedValue(value);
				toast.success(t("usersTable.qrCopied"), { duration: 1800 });
			})
			.catch(() =>
				toast.error(t("usersTable.copyFailed"), { duration: 1800 }),
			);
	};

	return (
		<div className="flex w-full flex-col items-center gap-4">
			<button
				ref={qrRef}
				type="button"
				aria-label={label}
				title={t("qrcodeDialog.clickToCopy")}
				onClick={() => {
					if (swiped.current) {
						swiped.current = false;
						return;
					}
					void copyQrImage();
				}}
				onTouchStart={(event) => {
					touchStartX.current = event.touches[0]?.clientX ?? null;
					swiped.current = false;
				}}
				onTouchEnd={(event) => {
					const startX = touchStartX.current;
					touchStartX.current = null;
					if (startX === null || !onSwipe) return;
					const delta = (event.changedTouches[0]?.clientX ?? startX) - startX;
					if (Math.abs(delta) < 40) return;
					swiped.current = true;
					onSwipe(delta);
				}}
				className="cursor-pointer touch-manipulation rounded-[18px] bg-white p-3.5 shadow-sm ring-1 ring-black/10 transition-transform duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] active:scale-[0.98] min-[769px]:hover:ring-black/20 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-panel-accent"
			>
				<QRCodeCanvas
					value={value}
					size={size}
					level="M"
					includeMargin={false}
				/>
			</button>

			<div className="flex w-full min-w-0 items-center gap-2 rounded-[12px] border border-panel-border/85 bg-panel-elevated/45 p-1.5 ps-3">
				<p
					dir="ltr"
					title={value}
					className="min-w-0 flex-1 truncate text-xs text-panel-text-muted rb-tabular [unicode-bidi:isolate]"
				>
					{value}
				</p>
				<Button
					type="button"
					variant="outline"
					size="sm"
					onClick={() => void copyText()}
					className={cn(
						"h-8 shrink-0 gap-1.5 rounded-[9px] px-3 text-xs font-semibold max-md:min-h-11",
						copied
							? "border-emerald-500/45 bg-emerald-500/12 text-emerald-700 dark:text-emerald-300 min-[769px]:hover:border-emerald-500/60 min-[769px]:hover:bg-emerald-500/18 min-[769px]:hover:text-emerald-700 dark:min-[769px]:hover:text-emerald-300"
							: "border-panel-border/80 bg-panel-surface text-panel-text-secondary min-[769px]:hover:bg-panel-elevated min-[769px]:hover:text-panel-text",
					)}
				>
					{copied ? (
						<Check aria-hidden="true" className="size-3.5 shrink-0" />
					) : (
						<Copy aria-hidden="true" className="size-3.5 shrink-0" />
					)}
					<span>{copied ? t("copied") : t("copy")}</span>
				</Button>
			</div>
		</div>
	);
};

export const QRCodeDialog: FC = () => {
	const { t, i18n } = useTranslation();
	const isRTL = i18n.dir(i18n.language) === "rtl";
	const QRcodeLinks = useDashboard((state) => state.QRcodeLinks);
	const qrCodeUsername = useDashboard((state) => state.qrCodeUsername);
	const setQRCode = useDashboard((state) => state.setQRCode);
	const setSubLink = useDashboard((state) => state.setSubLink);
	const subscribeUrl = useDashboard((state) => state.subscribeUrl);
	const [configIndex, setConfigIndex] = useState(0);
	const [selectedTab, setSelectedTab] = useState<"subscription" | "configs">(
		() => (subscribeUrl ? "subscription" : "configs"),
	);
	const qrSize = useBreakpointValue({ base: 200, sm: 220 }) ?? 200;

	const configItems = useMemo(
		() =>
			(QRcodeLinks ?? []).map((link, itemIndex) => ({
				link,
				label:
					getConfigLabelFromLink(link) ||
					t("userDialog.links.configFallback", { index: itemIndex + 1 }),
			})),
		[QRcodeLinks, t],
	);

	const activeIndex = Math.min(configIndex, Math.max(configItems.length - 1, 0));
	const activeConfig = configItems[activeIndex];
	const hasSubscription = Boolean(subscribeUrl);
	const hasConfigs = configItems.length > 0 && Boolean(activeConfig);
	const effectiveTab: "subscription" | "configs" =
		hasSubscription && hasConfigs
			? selectedTab
			: hasSubscription
				? "subscription"
				: "configs";
	const subscribeQrLink = subscribeUrl
		? String(subscribeUrl).startsWith("/")
			? window.location.origin + subscribeUrl
			: String(subscribeUrl)
		: "";
	const sourceSignature = `${subscribeUrl ?? ""}\0${(QRcodeLinks ?? []).join("\0")}`;
	const lastSignatureRef = useRef(sourceSignature);

	useEffect(() => {
		if (lastSignatureRef.current === sourceSignature) return;
		lastSignatureRef.current = sourceSignature;
		setConfigIndex(0);
		setSelectedTab(hasSubscription ? "subscription" : "configs");
	}, [hasSubscription, sourceSignature]);

	const onClose = () => {
		setQRCode(null);
		setSubLink(null);
	};

	const stepConfig = (step: number) =>
		setConfigIndex(
			(current) => (current + step + configItems.length) % configItems.length,
		);

	const showingConfigs = effectiveTab === "configs" && Boolean(activeConfig);
	const qrValue = showingConfigs ? (activeConfig?.link ?? "") : subscribeQrLink;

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
				className="flex max-h-[min(620px,calc(100dvh-2rem))] w-[calc(100vw-1.5rem)] flex-col gap-0 overflow-hidden rounded-[20px] border border-panel-border bg-panel-surface p-0 text-panel-text shadow-[0_24px_64px_-12px_rgba(0,0,0,0.48)] sm:w-full sm:max-w-[420px]"
			>
				<DialogHeader className="flex flex-row items-center justify-between gap-3 border-b border-panel-border/70 px-5 py-3.5 text-start">
					<div className="flex min-w-0 items-center gap-2.5">
						<div className="flex size-8 shrink-0 items-center justify-center rounded-[10px] bg-panel-accent/12 text-panel-accent">
							<QrCode aria-hidden="true" className="size-4" />
						</div>
						<div className="min-w-0">
							<DialogTitle className="truncate text-[15px] font-bold tracking-[-0.01em] text-panel-text">
								{t("usersTable.qrCode")}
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

				<div className="overflow-y-auto px-5 py-4">
					{hasSubscription || hasConfigs ? (
						<div className="flex flex-col">
							{hasSubscription && hasConfigs ? (
								<Tabs
									dir={isRTL ? "rtl" : "ltr"}
									value={effectiveTab}
									onValueChange={(next) =>
										setSelectedTab(next as "subscription" | "configs")
									}
									className="mb-4 w-full"
								>
									<TabsList className="w-full rounded-[12px] bg-panel-elevated/65 p-1">
										<TabsTrigger
											value="subscription"
											className="flex-1 rounded-[9px] text-xs font-semibold sm:text-[13px]"
										>
											{t("userDialog.links.subscription")}
										</TabsTrigger>
										<TabsTrigger
											value="configs"
											className="flex-1 rounded-[9px] text-xs font-semibold sm:text-[13px]"
										>
											{t("userDialog.links.configs")}
										</TabsTrigger>
									</TabsList>
								</Tabs>
							) : null}

							<div
								aria-hidden={!showingConfigs}
								className={cn(
									"grid transition-[grid-template-rows,margin-bottom] duration-220 ease-[cubic-bezier(0.23,1,0.32,1)] motion-reduce:transition-none",
									showingConfigs
										? "mb-4 grid-rows-[1fr]"
										: "mb-0 grid-rows-[0fr] pointer-events-none",
								)}
							>
								<div className="overflow-hidden">
									<div
										className={cn(
											"flex items-center justify-between gap-2 rounded-[12px] border border-panel-border/75 bg-panel-elevated/35 p-1.5 transition-transform duration-220 ease-[cubic-bezier(0.23,1,0.32,1)] motion-reduce:transition-none",
											showingConfigs ? "translate-y-0" : "-translate-y-2",
										)}
									>
										<Button
											type="button"
											variant="outline"
											size="icon"
											aria-label={t("a11y.previous")}
											disabled={!showingConfigs || configItems.length < 2}
											onClick={() => stepConfig(-1)}
											className="size-8 shrink-0 rounded-[9px] border-panel-border/80 bg-panel-surface text-panel-text-secondary min-[769px]:hover:bg-panel-elevated min-[769px]:hover:text-panel-text max-md:size-11"
										>
											<ChevronLeft
												aria-hidden="true"
												className="size-4 rtl:rotate-180"
											/>
										</Button>
										<div className="min-w-0 flex-1 text-center">
											<p className="truncate text-[13px] font-semibold text-panel-text">
												{activeConfig ? (
													<AppleEmojiText>{activeConfig.label}</AppleEmojiText>
												) : null}
											</p>
											{configItems.length > 0 ? (
												<p className="text-[11px] text-panel-text-muted rb-tabular tabular-nums">
													<span
														dir="ltr"
														className="inline-block [unicode-bidi:isolate]"
													>
														{activeIndex + 1} / {configItems.length}
													</span>
												</p>
											) : null}
										</div>
										<Button
											type="button"
											variant="outline"
											size="icon"
											aria-label={t("a11y.next")}
											disabled={!showingConfigs || configItems.length < 2}
											onClick={() => stepConfig(1)}
											className="size-8 shrink-0 rounded-[9px] border-panel-border/80 bg-panel-surface text-panel-text-secondary min-[769px]:hover:bg-panel-elevated min-[769px]:hover:text-panel-text max-md:size-11"
										>
											<ChevronRight
												aria-hidden="true"
												className="size-4 rtl:rotate-180"
											/>
										</Button>
									</div>
								</div>
							</div>

							<QRCopyPanel
								value={qrValue}
								size={qrSize}
								label={
									showingConfigs
										? t("a11y.copyConfig")
										: t("a11y.copySubscriptionLink")
								}
								copiedToastMessage={
									showingConfigs
										? t("usersTable.configCopied")
										: t("usersTable.subscriptionCopied")
								}
								onSwipe={
									showingConfigs && configItems.length > 1
										? (delta) =>
												setConfigIndex((current) =>
													getSwipeTargetIndex(
														current,
														configItems.length,
														delta,
													),
												)
										: undefined
								}
							/>
						</div>
					) : (
						<p className="py-6 text-center text-sm text-panel-text-muted">
							{t("userDialog.links.noConfigs")}
						</p>
					)}
				</div>
			</DialogContent>
		</Dialog>
	);
};
