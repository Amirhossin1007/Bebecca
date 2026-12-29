import { cn } from "lib/cn";
import { type FC, type ReactNode, useEffect, useState } from "react";

export const useExpandPresence = (open: boolean, fallbackMs = 220) => {
	const [mounted, setMounted] = useState(open);
	const [revealed, setRevealed] = useState(open);

	useEffect(() => {
		if (open) {
			setMounted(true);
			return undefined;
		}

		setRevealed(false);
		const timer = window.setTimeout(() => setMounted(false), fallbackMs);
		return () => window.clearTimeout(timer);
	}, [fallbackMs, open]);

	useEffect(() => {
		if (!open || !mounted) return undefined;
		let secondFrame = 0;
		const firstFrame = window.requestAnimationFrame(() => {
			secondFrame = window.requestAnimationFrame(() => {
				setRevealed(true);
			});
		});
		return () => {
			window.cancelAnimationFrame(firstFrame);
			if (secondFrame) window.cancelAnimationFrame(secondFrame);
		};
	}, [mounted, open]);

	const handleTransitionEnd = (isSelfTarget: boolean) => {
		if (!open && isSelfTarget) {
			setMounted(false);
		}
	};

	return { mounted, revealed, handleTransitionEnd };
};

type ExpandRevealProps = {
	open: boolean;
	children: ReactNode;
	className?: string;
	innerClassName?: string;
};

export const ExpandReveal: FC<ExpandRevealProps> = ({
	open,
	children,
	className,
	innerClassName,
}) => {
	const { mounted, revealed, handleTransitionEnd } = useExpandPresence(open);

	if (!mounted) return null;

	return (
		<div
			data-slot="expand-reveal"
			data-open={revealed ? "true" : "false"}
			inert={!open || undefined}
			onTransitionEnd={(event) => {
				if (event.propertyName === "grid-template-rows") {
					handleTransitionEnd(event.target === event.currentTarget);
				}
			}}
			className={cn(
				"grid overflow-hidden transition-[grid-template-rows] duration-[180ms] ease-[cubic-bezier(0.23,1,0.32,1)] motion-reduce:transition-none",
				revealed ? "grid-rows-[1fr]" : "grid-rows-[0fr]",
				className,
			)}
		>
			<div className="min-h-0 overflow-hidden">
				<div
					className={cn(
						"transition-transform duration-[180ms] ease-[cubic-bezier(0.23,1,0.32,1)] motion-reduce:transition-none",
						revealed ? "translate-y-0" : "-translate-y-1.5",
						innerClassName,
					)}
				>
					{children}
				</div>
			</div>
		</div>
	);
};
