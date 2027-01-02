import { toast } from "components/ui/sonner";
import { cn } from "lib/cn";
import { AlertCircle, Check } from "lucide-react";
import { QRCodeCanvas } from "qrcode.react";
import { type FC, useEffect, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { copyTextToClipboard } from "utils/clipboard";
import { canRenderQr } from "./subscriptionParsers";

type CopyableQrCardProps = {
	value: string;
	size: number;
	ariaLabel?: string;
	fallbackCopyText?: string;
	className?: string;
};

export const CopyableQrCard: FC<CopyableQrCardProps> = ({
	value,
	size,
	ariaLabel,
	fallbackCopyText,
	className,
}) => {
	const { t } = useTranslation();
	const [copiedImage, setCopiedImage] = useState(false);
	const buttonRef = useRef<HTMLButtonElement>(null);

	useEffect(() => {
		if (!copiedImage) return undefined;
		const timer = window.setTimeout(() => setCopiedImage(false), 2000);
		return () => window.clearTimeout(timer);
	}, [copiedImage]);

	if (!canRenderQr(value)) {
		return (
			<output
				className={cn(
					"flex max-w-[320px] items-start gap-2 rounded-[14px] border border-panel-border/80 bg-panel-elevated/45 px-3.5 py-3 text-start text-xs leading-relaxed text-panel-text-secondary",
					className,
				)}
			>
				<AlertCircle
					aria-hidden="true"
					className="mt-0.5 size-4 shrink-0 text-amber-600 dark:text-amber-400"
				/>
				<span>{t("qrHub.tooLargeForQr")}</span>
			</output>
		);
	}

	const copyFallback = () => {
		const text = fallbackCopyText ?? value;
		if (!text) return;
		void copyTextToClipboard(text)
			.then(() => {
				setCopiedImage(true);
				toast.success(t("copied"), { duration: 1600 });
			})
			.catch(() => toast.error(t("usersTable.copyFailed"), { duration: 1800 }));
	};

	const handleCopyQrImage = async () => {
		const canvas = buttonRef.current?.querySelector("canvas");
		if (!canvas || !navigator.clipboard?.write) {
			copyFallback();
			return;
		}
		const blob = await new Promise<Blob | null>((resolve) =>
			canvas.toBlob(resolve, "image/png"),
		);
		if (!blob) {
			copyFallback();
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
		<button
			ref={buttonRef}
			type="button"
			aria-label={ariaLabel ?? t("qrcodeDialog.clickToCopy")}
			title={t("qrcodeDialog.clickToCopy")}
			onClick={() => void handleCopyQrImage()}
			className={cn(
				"relative cursor-pointer touch-manipulation rounded-[18px] bg-white p-3.5 shadow-sm transition-[transform,box-shadow] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] active:scale-[0.98] focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-panel-accent",
				copiedImage
					? "ring-2 ring-green-600/80 shadow-[0_8px_24px_-6px_rgba(22,163,74,0.28)]"
					: "ring-1 ring-black/10 min-[769px]:hover:ring-black/20",
				className,
			)}
		>
			<QRCodeCanvas value={value} size={size} level="M" includeMargin={false} />
			{copiedImage ? (
				<span className="pointer-events-none absolute inset-x-3 bottom-2.5 flex items-center justify-center">
					<span className="inline-flex items-center gap-1 rounded-full bg-green-600 px-2.5 py-1 text-[11px] font-semibold text-white shadow-md">
						<Check aria-hidden="true" className="size-3 shrink-0" />
						<span>{t("usersTable.qrImageCopied")}</span>
					</span>
				</span>
			) : null}
		</button>
	);
};
