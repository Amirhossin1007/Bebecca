import type * as React from "react";
import { cn } from "lib/cn";

function Textarea({ className, ...props }: React.ComponentProps<"textarea">) {
	return (
		<textarea
			data-slot="textarea"
			className={cn(
				"flex min-h-16 w-full rounded-md border border-panel-border bg-panel-elevated/45 px-3 py-2 text-sm text-panel-text shadow-xs transition-[color,background-color,border-color,box-shadow] outline-none placeholder:text-panel-text-muted disabled:cursor-not-allowed disabled:opacity-50 focus-visible:border-ring focus-visible:bg-panel-elevated/70 focus-visible:ring-[3px] focus-visible:ring-ring/45 aria-invalid:border-destructive aria-invalid:ring-destructive/20 max-md:text-base",
				className,
			)}
			{...props}
		/>
	);
}

export { Textarea };
