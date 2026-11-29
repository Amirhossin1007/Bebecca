import { Button } from "components/ui/button";
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogHeader,
	DialogTitle,
} from "components/ui/dialog";
import { toast } from "components/ui/sonner";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "components/ui/tabs";
import { useBreakpointValue } from "hooks/useBreakpointValue";
import { Check, ChevronLeft, ChevronRight, Copy, QrCode, X } from "lucide-react";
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
	const [copied, setCopied] = useState(false);
	const qrRef = useRef<HTMLButtonElement>(null);
	const touchStartX = useRef<number | null>(null);
	const swiped = useRef(false);

	useEffect(() => {
		if (!copied) return undefined;
		const timer = window.setTimeout(() => setCopied(false), 1800);
		return () => window.clearTimeout(timer);
	}, [copied]);

	const copyText = () =>
		copyTextToClipboard(value)
			.then(() => {
				setCopied(true);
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
				setCopied(true);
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
				className="rounded-[16px] bg-white p-3 shadow-sm ring-1 ring-black/5 transition-transform active:scale-[0.98] touch-manipulation min-[769px]:hover:ring-black/15 focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring"
			>
				<QRCodeCanvas
					value={value}
					size={size}
					level="M"
					includeMargin={false}
				/>
			</button>
			<div className="flex w-full min-w-0 items-center gap-2 rounded-[12px] border border-panel-border bg-panel-elevated/60 px-3 py-2">
				<p
					dir="ltr"
					title={value}
					className="min-w-0 flex-1 truncate text-xs text-panel-text-muted [unicode-bidi:isolate]"
				>
					{value}
				</p>
				<Button
					variant="outline"
					size="sm"
					onClick={() => void copyText()}
					className="shrink-0 gap-1.5 rounded-[10px] max-md:min-h-11"
				>
					{copied ? (
						<Check
							aria-hidden="true"
							className="size-4 text-emerald-700 dark:text-emerald-400"
						/>
					) : (
						<Copy aria-hidden="true" className="size-4" />
					)}
					{copied ? t("copied") : t("copy")}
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
	const subscribeQrLink = String(subscribeUrl).startsWith("/")
		? window.location.origin + subscribeUrl
		: String(subscribeUrl);

	const onClose = () => {
		setQRCode(null);
		setSubLink(null);
	};

	const stepConfig = (step: number) =>
		setConfigIndex(
			(current) => (current + step + configItems.length) % configItems.length,
		);

	const subscriptionView = (
		<QRCopyPanel
			value={subscribeQrLink}
			size={qrSize}
			label={t("a11y.copySubscriptionLink")}
			copiedToastMessage={t("usersTable.subscriptionCopied")}
		/>
	);

	const configsView = activeConfig && (
		<div className="flex w-full flex-col gap-4">
			<div className="flex items-center justify-between gap-3">
				<Button
					variant="outline"
					size="icon"
					aria-label={t("a11y.previous")}
					disabled={configItems.length < 2}
					onClick={() => stepConfig(-1)}
					className="rounded-[12px] max-md:size-11"
				>
					<ChevronLeft aria-hidden="true" className="rtl:rotate-180" />
				</Button>
				<div className="min-w-0 text-center">
					<p className="truncate text-sm font-semibold text-panel-text">
						{activeConfig.label}
					</p>
					<p className="text-xs rb-tabular tabular-nums text-panel-text-muted">
						<span dir="ltr" className="inline-block [unicode-bidi:isolate]">
							{activeIndex + 1} / {configItems.length}
						</span>
					</p>
				</div>
				<Button
					variant="outline"
					size="icon"
					aria-label={t("a11y.next")}
					disabled={configItems.length < 2}
					onClick={() => stepConfig(1)}
					className="rounded-[12px] max-md:size-11"
				>
					<ChevronRight aria-hidden="true" className="rtl:rotate-180" />
				</Button>
			</div>
			<QRCopyPanel
				key={activeIndex}
				value={activeConfig.link}
				size={qrSize}
				label={t("a11y.copyConfig")}
				copiedToastMessage={t("usersTable.configCopied")}
				onSwipe={
					configItems.length > 1
						? (delta) =>
								setConfigIndex((current) =>
									getSwipeTargetIndex(current, configItems.length, delta),
								)
						: undefined
				}
			/>
		</div>
	);

	const renderBody = () => {
		if (hasSubscription && configItems.length > 0) {
			return (
				<Tabs dir={isRTL ? "rtl" : "ltr"} defaultValue="subscription" className="w-full">
					<TabsList className="w-full rounded-[12px]">
						<TabsTrigger value="subscription">
							{t("userDialog.links.subscription")}
						</TabsTrigger>
						<TabsTrigger value="configs">
							{t("userDialog.links.configs")}
						</TabsTrigger>
					</TabsList>
					<TabsContent value="subscription" className="pt-5">
						{subscriptionView}
					</TabsContent>
					<TabsContent value="configs" className="pt-5">
						{configsView}
					</TabsContent>
				</Tabs>
			);
		}
		if (hasSubscription) return subscriptionView;
		if (configsView) return configsView;
		return (
			<p className="py-6 text-center text-sm text-panel-text-muted">
				{t("userDialog.links.noConfigs")}
			</p>
		);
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
				className="flex max-h-[min(580px,calc(100dvh-2rem))] w-[calc(100vw-1.5rem)] flex-col gap-0 overflow-hidden rounded-[20px] border border-panel-border bg-panel-surface p-0 text-panel-text shadow-[0_24px_64px_-12px_rgba(0,0,0,0.48)] sm:w-full sm:max-w-md"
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
							{qrCodeUsername && (
								<DialogDescription className="truncate text-start text-xs text-panel-text-muted">
									<span dir="ltr" className="inline-block [unicode-bidi:isolate]">
										{qrCodeUsername}
									</span>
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
				<div className="overflow-y-auto px-5 py-4">{renderBody()}</div>
			</DialogContent>
		</Dialog>
	);
};
