import { Button } from "components/ui/button";
import { cn } from "lib/cn";
import {
	type ComponentPropsWithoutRef,
	type FC,
	type PropsWithChildren,
	type ReactNode,
	useEffect,
	useState,
} from "react";
import { useTranslation } from "react-i18next";

type BulkActionBarProps = PropsWithChildren<
	ComponentPropsWithoutRef<"div"> & {
		selectedCount: number;
		onClear?: () => void;
		selectedLabel?: ReactNode;
	}
>;

const isModalOpen = () =>
	Array.from(
		document.querySelectorAll<HTMLElement>(
			'[role="dialog"][data-state="open"], [role="alertdialog"][data-state="open"]',
		),
	).some((element) => !element.closest("[data-radix-popper-content-wrapper]"));

const useModalOpen = (active: boolean) => {
	const [isOpen, setIsOpen] = useState(false);
	useEffect(() => {
		if (!active) {
			setIsOpen(false);
			return undefined;
		}
		let rafId: number | null = null;
		const update = () => {
			rafId = null;
			setIsOpen(isModalOpen());
		};
		const schedule = () => {
			if (rafId !== null) return;
			rafId = window.requestAnimationFrame(update);
		};
		update();
		const observer = new MutationObserver((mutations) => {
			for (const mutation of mutations) {
				if (mutation.attributeName === "data-state") {
					schedule();
					return;
				}
				if (mutation.type === "childList") {
					schedule();
					return;
				}
			}
		});
		observer.observe(document.body, {
			childList: true,
			subtree: true,
			attributes: true,
			attributeFilter: ["data-state"],
		});
		return () => {
			observer.disconnect();
			if (rafId !== null) {
				window.cancelAnimationFrame(rafId);
			}
		};
	}, [active]);
	return isOpen;
};

export const BulkActionBar: FC<BulkActionBarProps> = ({
	selectedCount,
	onClear,
	selectedLabel,
	children,
	className,
	...props
}) => {
	const { t } = useTranslation();
	const isModalOpenNow = useModalOpen(selectedCount > 0);
	const isVisible = selectedCount > 0 && !isModalOpenNow;

	return (
		<div
			data-slot="bulk-action-bar"
			data-visible={isVisible ? "true" : undefined}
			aria-hidden={!isVisible}
			{...props}
			className={cn(
				"start-3 end-3 min-[769px]:start-[calc(var(--rb-sidebar-offset,_0px)_+_16px)] min-[769px]:end-4",
				"fixed bottom-[calc(env(safe-area-inset-bottom,0px)+84px)] z-40 max-w-[calc(100vw-24px)] min-[769px]:max-w-[calc(100vw_-_var(--rb-sidebar-offset,_0px)_-_32px)] overflow-hidden rounded-[20px] border border-panel-border-strong bg-panel-surface px-4 py-3 shadow-[0_16px_40px_-12px_rgba(0,0,0,0.38)] transition-[opacity,transform] duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] min-[769px]:bottom-[calc(env(safe-area-inset-bottom,0px)+16px)] md:px-5 md:py-3.5",
				isVisible
					? "pointer-events-auto translate-y-0 opacity-100"
					: "pointer-events-none translate-y-3 opacity-0",
				className,
			)}
		>
			<div className="relative z-[1] flex flex-wrap items-center justify-between gap-3">
				<div className="flex flex-row items-center gap-3">
					<p className="text-sm font-semibold text-panel-text tabular-nums">
						{selectedLabel ??
							t("usersTable.selectedCount", {
								count: selectedCount,
							})}
					</p>
					{onClear && (
						<Button
							onClick={onClear}
							variant="ghost"
							size="xs"
							className="rounded-[12px] text-panel-text-secondary min-[769px]:hover:text-panel-text max-md:min-h-11"
						>
							{t("clear")}
						</Button>
					)}
				</div>
				<div className="flex flex-row flex-wrap items-center justify-end gap-2">
					{children}
				</div>
			</div>
		</div>
	);
};
