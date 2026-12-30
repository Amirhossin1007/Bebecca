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
import { copyTextToClipboard } from "utils/clipboard";
import { getConfigLabelFromLink } from "utils/configLabel";
import { formatLocalizedNumber, isPersianLanguage } from "utils/userFormatting";
import { wireguardLinkToConfig } from "utils/wireguardQr";
import { useDashboard } from "../contexts/DashboardContext";

type QRCopyPanelProps = {
	value: string;
	qrValue?: string;
	size: number;
	label: string;
	copiedToastMessage: string;
	slideKey?: string;
	slideClassName?: string;
	onSwipeStep?: (step: number) => void;
};

const QRCopyPanel = ({
	value,
	qrValue,
	size,
	label,
	copiedToastMessage,
	slideKey,
	slideClassName,
	onSwipeStep,
}: QRCopyPanelProps) => {
	const { t } = useTranslation();
	const [copiedTextValue, setCopiedTextValue] = useState<string | null>(null);
	const [copiedImageValue, setCopiedImageValue] = useState<string | null>(null);
	const copiedText = copiedTextValue === value;
	const copiedImage = copiedImageValue === value;
	const qrRef = useRef<HTMLButtonElement>(null);
	const touchStartX = useRef<number | null>(null);
	const swiped = useRef(false);

	useEffect(() => {
		if (!copiedTextValue) return undefined;
		const timer = window.setTimeout(() => setCopiedTextValue(null), 1800);
		return () => window.clearTimeout(timer);
	}, [copiedTextValue]);

	useEffect(() => {
		if (!copiedImageValue) return undefined;
		const timer = window.setTimeout(() => setCopiedImageValue(null), 2200);
		return () => window.clearTimeout(timer);
	}, [copiedImageValue]);

	const copyText = () =>
		copyTextToClipboard(value)
			.then(() => {
				setCopiedTextValue(value);
				toast.success(copiedToastMessage, { duration: 1800 });
			})
			.catch(() => toast.error(t("usersTable.copyFailed"), { duration: 1800 }));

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
				setCopiedImageValue(value);
				toast.success(t("usersTable.qrCopied"), { duration: 1800 });
			})
			.catch(() => toast.error(t("usersTable.copyFailed"), { duration: 1800 }));
	};

	return (
		<div className="flex w-full flex-col items-center gap-3.5">
			<div className="relative flex justify-center overflow-hidden p-1">
				<button
					key={slideKey ?? value}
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
						if (startX === null || !onSwipeStep) return;
						const delta = (event.changedTouches[0]?.clientX ?? startX) - startX;
						if (Math.abs(delta) < 40) return;
						swiped.current = true;
						onSwipeStep(delta > 0 ? -1 : 1);
					}}
					className={cn(
						"relative cursor-pointer touch-manipulation rounded-[18px] bg-white p-3.5 shadow-sm transition-[transform,box-shadow] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] active:scale-[0.98] focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-panel-accent",
						copiedImage
							? "ring-2 ring-green-600/80 shadow-[0_8px_24px_-6px_rgba(22,163,74,0.28)]"
							: "ring-1 ring-black/10 min-[769px]:hover:ring-black/20",
						slideClassName,
					)}
				>
					<QRCodeCanvas
						value={qrValue ?? value}
						size={size}
						level="M"
						includeMargin={false}
					/>
					{copiedImage ? (
						<span className="pointer-events-none absolute inset-x-3 bottom-2.5 flex items-center justify-center">
							<span className="inline-flex items-center gap-1 rounded-full bg-green-600 px-2.5 py-1 text-[11px] font-semibold text-white shadow-md animate-rb-pop-in motion-reduce:animate-none">
								<Check aria-hidden="true" className="size-3 shrink-0" />
								<span>{t("usersTable.qrImageCopied")}</span>
							</span>
						</span>
					) : null}
				</button>
			</div>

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
						copiedText
							? "border-green-600/40 bg-green-600/12 text-green-700 dark:border-panel-success/45 dark:bg-panel-success/16 dark:text-panel-success min-[769px]:hover:border-green-600/60 min-[769px]:hover:bg-green-600/18 min-[769px]:hover:text-green-700 dark:min-[769px]:hover:border-panel-success/70 dark:min-[769px]:hover:bg-panel-success/22 dark:min-[769px]:hover:text-panel-success"
							: "border-panel-border/80 bg-panel-surface text-panel-text-secondary dark:border-panel-border/80 dark:bg-panel-surface dark:text-panel-text-secondary min-[769px]:hover:bg-panel-elevated min-[769px]:hover:text-panel-text dark:min-[769px]:hover:bg-panel-elevated dark:min-[769px]:hover:text-panel-text",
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
	);
};

export const QRCodeDialog: FC = () => {
	const { t, i18n } = useTranslation();
	const lang = i18n.resolvedLanguage || i18n.language || "en";
	const isFa = isPersianLanguage(lang);
	const isRTL = i18n.dir(i18n.language) === "rtl";
	const QRcodeLinks = useDashboard((state) => state.QRcodeLinks);
	const qrCodeUsername = useDashboard((state) => state.qrCodeUsername);
	const setQRCode = useDashboard((state) => state.setQRCode);
	const setSubLink = useDashboard((state) => state.setSubLink);
	const subscribeUrl = useDashboard((state) => state.subscribeUrl);
	const [configIndex, setConfigIndex] = useState(0);
	const [slideState, setSlideState] = useState<{
		version: number;
		direction: "next" | "prev";
	}>({ version: 0, direction: "next" });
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

	const activeIndex = Math.min(
		configIndex,
		Math.max(configItems.length - 1, 0),
	);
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
		setSlideState({ version: 0, direction: "next" });
		setSelectedTab(hasSubscription ? "subscription" : "configs");
	}, [hasSubscription, sourceSignature]);

	const onClose = () => {
		setQRCode(null);
		setSubLink(null);
	};

	const stepConfig = (step: number) => {
		if (configItems.length < 2) return;
		setConfigIndex(
			(current) => (current + step + configItems.length) % configItems.length,
		);
		setSlideState((current) => ({
			version: current.version + 1,
			direction: step >= 0 ? "next" : "prev",
		}));
	};

	const showingConfigs = effectiveTab === "configs" && Boolean(activeConfig);
	const qrValue = showingConfigs ? (activeConfig?.link ?? "") : subscribeQrLink;
	const qrSlideClassName =
		slideState.version > 0 && showingConfigs
			? cn(
					slideState.direction === "next"
						? isRTL
							? "animate-rb-qr-prev"
							: "animate-rb-qr-next"
						: isRTL
							? "animate-rb-qr-next"
							: "animate-rb-qr-prev",
					"motion-reduce:animate-none",
				)
			: "animate-in fade-in-0 duration-150 motion-reduce:animate-none";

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

				<div className="overflow-y-auto px-5 py-3.5">
					{hasSubscription || hasConfigs ? (
						<div className="flex flex-col">
							{hasSubscription && hasConfigs ? (
								<Tabs
									dir={isRTL ? "rtl" : "ltr"}
									value={effectiveTab}
									onValueChange={(next) =>
										setSelectedTab(next as "subscription" | "configs")
									}
									className="mb-3 w-full"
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

							<div className="mb-3 flex min-h-[56px] items-center justify-between gap-2 overflow-hidden rounded-[12px] border border-panel-border/75 bg-panel-elevated/35 p-1.5">
								{showingConfigs && activeConfig ? (
									<>
										<Button
											type="button"
											variant="outline"
											size="icon"
											aria-label={t("a11y.previous")}
											disabled={configItems.length < 2}
											onClick={() => stepConfig(-1)}
											className="size-8 shrink-0 rounded-[9px] border-panel-border/80 bg-panel-surface text-panel-text-secondary dark:border-panel-border/80 dark:bg-panel-surface min-[769px]:hover:bg-panel-elevated min-[769px]:hover:text-panel-text dark:min-[769px]:hover:bg-panel-elevated dark:min-[769px]:hover:text-panel-text max-md:size-11"
										>
											<ChevronLeft
												aria-hidden="true"
												className="size-4 rtl:rotate-180"
											/>
										</Button>
										<div
											key={`configs-${activeIndex}-${slideState.version}`}
											className={cn(
												"min-w-0 flex-1 text-center",
												qrSlideClassName,
											)}
										>
											<p className="truncate text-[13px] font-semibold text-panel-text">
												<AppleEmojiText>{activeConfig.label}</AppleEmojiText>
											</p>
											{configItems.length > 0 ? (
												<p
													className={cn(
														"text-[11px] text-panel-text-muted",
														isFa
															? "[font-variant-numeric:normal] [font-feature-settings:normal]"
															: "rb-tabular tabular-nums",
													)}
												>
													<span
														dir={isFa ? "rtl" : "ltr"}
														className="inline-block [unicode-bidi:isolate]"
													>
														{formatLocalizedNumber(activeIndex + 1, lang, {
															useGrouping: false,
														})}{" "}
														{isFa ? "از" : "/"}{" "}
														{formatLocalizedNumber(configItems.length, lang, {
															useGrouping: false,
														})}
													</span>
												</p>
											) : null}
										</div>
										<Button
											type="button"
											variant="outline"
											size="icon"
											aria-label={t("a11y.next")}
											disabled={configItems.length < 2}
											onClick={() => stepConfig(1)}
											className="size-8 shrink-0 rounded-[9px] border-panel-border/80 bg-panel-surface text-panel-text-secondary dark:border-panel-border/80 dark:bg-panel-surface min-[769px]:hover:bg-panel-elevated min-[769px]:hover:text-panel-text dark:min-[769px]:hover:bg-panel-elevated dark:min-[769px]:hover:text-panel-text max-md:size-11"
										>
											<ChevronRight
												aria-hidden="true"
												className="size-4 rtl:rotate-180"
											/>
										</Button>
									</>
								) : (
									<div
										key="subscription"
										className="min-w-0 flex-1 px-2 text-center animate-in fade-in-0 duration-150"
									>
										<p className="truncate text-[13px] font-semibold text-panel-text">
											{t("userDialog.links.subscription")}
										</p>
										<p className="truncate text-[11px] text-panel-text-muted">
											{t("qrcodeDialog.clickToCopy")}
										</p>
									</div>
								)}
							</div>

							<QRCopyPanel
								value={qrValue}
								qrValue={
									showingConfigs && activeConfig
										? (wireguardLinkToConfig(
												activeConfig.link,
												qrCodeUsername,
											) ?? undefined)
										: undefined
								}
								size={qrSize}
								slideKey={
									showingConfigs
										? `qr-${activeIndex}-${slideState.version}`
										: "qr-subscription"
								}
								slideClassName={qrSlideClassName}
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
								onSwipeStep={
									showingConfigs && configItems.length > 1
										? stepConfig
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
