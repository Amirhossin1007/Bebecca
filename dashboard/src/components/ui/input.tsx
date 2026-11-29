import type * as React from "react";
import { cn } from "lib/cn";

function Input({ className, type = "text", ...props }: React.ComponentProps<"input">) {
	return (
		<input
			type={type}
			data-slot="input"
			className={cn(
				"flex h-9 w-full min-w-0 rounded-md border border-panel-border bg-panel-elevated/45 px-3 py-1 text-sm text-panel-text shadow-xs transition-[color,background-color,border-color,box-shadow] outline-none placeholder:text-panel-text-muted selection:bg-primary selection:text-primary-foreground disabled:pointer-events-none disabled:cursor-not-allowed disabled:opacity-50 focus-visible:border-ring focus-visible:bg-panel-elevated/70 focus-visible:ring-[3px] focus-visible:ring-ring/45 aria-invalid:border-destructive aria-invalid:ring-destructive/20 max-md:min-h-11 max-md:text-base",
				className,
			)}
			{...props}
		/>
	);
}

export { Input };
