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
};

export const RowActionButton = forwardRef<
	HTMLButtonElement,
	RowActionButtonProps
>(function RowActionButton(
	{ label, icon, danger = false, tooltip, className, type = "button", ...props },
	ref,
) {
	return (
		<Tooltip>
			<TooltipTrigger asChild>
				<span className="inline-flex">
					<button
						ref={ref}
						type={type}
						aria-label={label}
						className={cn(
							buttonVariants({ variant: "ghost", size: "icon-sm" }),
							"rounded-[10px] max-md:size-11",
							danger
								? "text-red-700 dark:text-red-400 min-[769px]:hover:bg-panel-danger/12 min-[769px]:hover:text-red-700 dark:min-[769px]:hover:text-red-400"
								: "text-panel-text-secondary min-[769px]:hover:bg-panel-elevated min-[769px]:hover:text-panel-text",
							className,
						)}
						{...props}
					>
						{icon}
					</button>
				</span>
			</TooltipTrigger>
			<TooltipContent>{tooltip ?? label}</TooltipContent>
		</Tooltip>
	);
});
