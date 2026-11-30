import {
	AlertDialog,
	AlertDialogAction,
	AlertDialogCancel,
	AlertDialogContent,
	AlertDialogDescription,
	AlertDialogTitle,
} from "components/ui/alert-dialog";
import { Button } from "components/ui/button";
import { useDisclosure } from "hooks/useDisclosure";
import { cn } from "lib/cn";
import { TriangleAlert, X } from "lucide-react";
import {
	cloneElement,
	type MouseEvent,
	type ReactElement,
	type ReactNode,
	useRef,
	useState,
} from "react";
import { useTranslation } from "react-i18next";

export type ConfirmDialogProps = {
	open: boolean;
	title: ReactNode;
	description: ReactNode;
	confirmLabel?: string;
	cancelLabel?: string;
	colorScheme?: string;
	loading?: boolean;
	isConfirmDisabled?: boolean;
	onClose: () => void;
	onConfirm: () => void | Promise<void>;
};

export const ConfirmDialog = ({
	open: isOpen,
	title,
	description,
	confirmLabel,
	cancelLabel,
	colorScheme = "primary",
	loading: isLoading,
	isConfirmDisabled = false,
	onClose,
	onConfirm,
}: ConfirmDialogProps) => {
	const { t, i18n } = useTranslation();
	const isRTL = i18n.dir(i18n.language) === "rtl";
	const cancelRef = useRef<HTMLButtonElement | null>(null);
	const isDanger = colorScheme === "red";
	const isWarning = colorScheme === "orange" || colorScheme === "yellow";
	const iconBadgeClass = isDanger
		? "bg-red-500/12 text-red-600 dark:bg-red-400/16 dark:text-red-400"
		: isWarning
			? "bg-amber-500/12 text-amber-600 dark:bg-amber-400/16 dark:text-amber-400"
			: "bg-panel-accent/12 text-panel-accent";

	return (
		<AlertDialog
			open={isOpen}
			onOpenChange={(next) => {
				if (!next && !isLoading) onClose();
			}}
		>
			<AlertDialogContent
				dir={isRTL ? "rtl" : "ltr"}
				onEscapeKeyDown={(event) => {
					if (isLoading) event.preventDefault();
				}}
				onKeyDown={(event) => {
					if (event.key !== "Enter" || isLoading || isConfirmDisabled) return;
					if (event.target === cancelRef.current) return;
					event.preventDefault();
					void onConfirm();
				}}
				className="flex max-h-[calc(100dvh-2rem)] w-[calc(100vw-1.5rem)] max-w-[420px] flex-col gap-5 overflow-hidden rounded-[20px] border border-panel-border bg-panel-surface p-5 text-panel-text shadow-[0_24px_64px_-12px_rgba(0,0,0,0.48)] sm:w-full sm:max-w-[420px]"
			>
				<div className="flex items-start gap-3">
					<div
						className={cn(
							iconBadgeClass,
							"flex size-9 shrink-0 items-center justify-center rounded-[11px]",
						)}
					>
						<TriangleAlert aria-hidden="true" className="size-4" />
					</div>
					<div className="min-w-0 flex-1 pt-0.5 text-start">
						<AlertDialogTitle className="truncate text-[15px] font-bold tracking-[-0.01em] text-panel-text rb-confirm-dialog-content">
							{title}
						</AlertDialogTitle>
						<AlertDialogDescription asChild>
							<div className="mt-1.5 max-h-[45dvh] overflow-y-auto text-[13px] leading-relaxed text-panel-text-secondary">
								{typeof description === "string" ? (
									<p>{description}</p>
								) : (
									description
								)}
							</div>
						</AlertDialogDescription>
					</div>
					<Button
						type="button"
						variant="ghost"
						size="icon-sm"
						disabled={isLoading}
						onClick={onClose}
						aria-label={t("close")}
						className="size-8 shrink-0 rounded-[10px] text-panel-text-muted min-[769px]:hover:bg-panel-elevated min-[769px]:hover:text-panel-text max-md:size-11"
					>
						<X aria-hidden="true" className="size-4" />
					</Button>
				</div>

				<div className="flex flex-row items-center justify-end gap-2 rb-confirm-dialog-actions">
					<AlertDialogCancel asChild>
						<Button
							ref={cancelRef}
							type="button"
							variant="outline"
							disabled={isLoading}
							size="sm"
							className="h-9 min-w-[82px] rounded-[12px] border-panel-border/85 bg-transparent px-4 text-xs font-semibold text-panel-text-secondary min-[769px]:hover:bg-panel-elevated min-[769px]:hover:text-panel-text max-md:min-h-11 sm:text-[13px]"
						>
							{cancelLabel ?? t("cancel")}
						</Button>
					</AlertDialogCancel>
					<AlertDialogAction asChild>
						<Button
							type="button"
							variant={isDanger ? "destructive" : "default"}
							disabled={isConfirmDisabled}
							onClick={(event) => {
								event.preventDefault();
								void onConfirm();
							}}
							size="sm"
							loading={isLoading}
							className={cn(
								"h-9 min-w-[88px] rounded-[12px] px-5 text-xs font-semibold max-md:min-h-11 sm:text-[13px]",
								isDanger
									? "bg-red-600 text-white min-[769px]:hover:bg-red-700 min-[769px]:hover:text-white dark:bg-red-600 dark:min-[769px]:hover:bg-red-500"
									: isWarning
										? "bg-amber-700 text-white min-[769px]:hover:bg-amber-800 min-[769px]:hover:text-white"
										: "bg-panel-accent text-white min-[769px]:hover:bg-panel-accent-hover min-[769px]:hover:text-white",
							)}
						>
							{confirmLabel ?? t("confirm")}
						</Button>
					</AlertDialogAction>
				</div>
			</AlertDialogContent>
		</AlertDialog>
	);
};

const stripHtmlTags = (value: string) => value.replace(/<[^>]*>/g, "");

export type DeleteConfirmDialogProps = {
	children: ReactElement;
	description?: ReactNode;
	confirmLabel?: string;
	cancelLabel?: string;
	loading?: boolean;
	disabled?: boolean;
	onConfirm: () => void | Promise<void>;
	onCancel?: () => void;
};

export const DeleteConfirmDialog = ({
	children,
	description,
	confirmLabel,
	cancelLabel,
	loading: isLoading,
	disabled: isDisabled,
	onConfirm,
	onCancel,
}: DeleteConfirmDialogProps) => {
	const { t } = useTranslation();
	const { isOpen, onClose, onOpen } = useDisclosure();
	const [isConfirming, setIsConfirming] = useState(false);
	const busy = Boolean(isLoading) || isConfirming;
	const confirmMessage =
		typeof description === "string"
			? stripHtmlTags(description)
			: (description ?? t("common.confirmDelete"));

	const handleClose = () => {
		if (busy) return;
		onCancel?.();
		onClose();
	};
	const handleConfirm = async () => {
		setIsConfirming(true);
		try {
			await onConfirm();
			onClose();
		} finally {
			setIsConfirming(false);
		}
	};
	const childProps = children.props as {
		onClick?: (event: MouseEvent<HTMLElement>) => void;
		onClickCapture?: (event: MouseEvent<HTMLElement>) => void;
	};
	const trigger = cloneElement(children, {
		onClickCapture: (event: MouseEvent<HTMLElement>) => {
			childProps.onClickCapture?.(event);
			if (event.defaultPrevented) return;
			event.preventDefault();
			event.stopPropagation();
			if (!isDisabled && !busy) onOpen();
		},
		onClick: (event: MouseEvent<HTMLElement>) => {
			childProps.onClick?.(event);
			event.stopPropagation();
		},
	} as Partial<typeof children.props>);

	return (
		<>
			{trigger}
			<ConfirmDialog
				open={isOpen}
				onClose={handleClose}
				onConfirm={handleConfirm}
				title={t("common.confirmAction")}
				description={confirmMessage}
				confirmLabel={confirmLabel ?? t("delete")}
				cancelLabel={cancelLabel ?? t("cancel")}
				colorScheme="red"
				loading={busy}
				isConfirmDisabled={Boolean(isDisabled)}
			/>
		</>
	);
};
