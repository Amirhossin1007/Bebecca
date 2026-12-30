import { buttonVariants } from "components/ui/button";
import { Tooltip, TooltipContent, TooltipTrigger } from "components/ui/tooltip";
import { cn } from "lib/cn";
import {
	type ComponentPropsWithoutRef,
	forwardRef,
	type ReactNode,
} from "react";

type RowActionButtonProps = Omit<
	ComponentPropsWithoutRef<"button">,
	"children"
> & {
	label: string;
	icon: ReactNode;
	danger?: boolean;
	tooltip?: string;
	nativeTooltip?: boolean;
};

export const RowActionButton = forwardRef<
	HTMLButtonElement,
	RowActionButtonProps
>(function RowActionButton(
	{
		label,
		icon,
		danger = false,
		tooltip,
		nativeTooltip = false,
		className,
		type = "button",
		onPointerDown,
		onMouseDown,
		...props
	},
	ref,
) {
	const button = (
		<button
			ref={ref}
			type={type}
			aria-label={label}
			title={nativeTooltip ? (tooltip ?? label) : undefined}
			onPointerDown={(event) => {
				event.stopPropagation();
				onPointerDown?.(event);
			}}
			onMouseDown={(event) => {
				event.stopPropagation();
				onMouseDown?.(event);
			}}
			className={cn(
				buttonVariants({ variant: "ghost", size: "icon-sm" }),
				"rounded-[10px] max-md:size-11",
				danger
					? "text-red-600 dark:text-red-400 min-[769px]:hover:bg-red-500/14 min-[769px]:hover:text-red-500 dark:min-[769px]:hover:bg-red-400/20 dark:min-[769px]:hover:text-red-300"
					: "text-panel-text-secondary min-[769px]:hover:bg-panel-elevated min-[769px]:hover:text-panel-text dark:min-[769px]:hover:bg-panel-elevated dark:min-[769px]:hover:text-panel-text",
				className,
			)}
			{...props}
		>
			{icon}
		</button>
	);

	if (nativeTooltip) {
		return button;
	}

	return (
		<Tooltip>
			<TooltipTrigger asChild>
				<span className="inline-flex">{button}</span>
			</TooltipTrigger>
			<TooltipContent>{tooltip ?? label}</TooltipContent>
		</Tooltip>
	);
});
