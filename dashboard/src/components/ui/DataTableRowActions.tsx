import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuItem,
	DropdownMenuTrigger,
} from "components/ui/dropdown-menu";
import { cn } from "lib/cn";
import { Ellipsis } from "lucide-react";
import {
	type FC,
	type MouseEvent as ReactMouseEvent,
	type ReactElement,
	type ReactNode,
	useState,
} from "react";
import { useTranslation } from "react-i18next";
import { RowActionButton } from "./row-actions";

const toneClass = (color?: string, isDanger?: boolean) => {
	if (isDanger) return "text-red-700 dark:text-red-400";
	return color ? `text-${color.replace(".", "-")}` : undefined;
};

export type RowActionItem = {
	id: string;
	label: ReactNode;
	icon?: ReactElement;
	onClick?: () => void;
	disabled?: boolean;
	disabledReason?: string;
	isDanger?: boolean;
	color?: string;
	pinned?: boolean;
};

type RowActionsMenuProps = {
	actions: RowActionItem[] | (() => RowActionItem[]);
	hasActions?: boolean;
	label?: string;
};

const getActionLabelText = (label: RowActionItem["label"]) =>
	typeof label === "string" || typeof label === "number" ? String(label) : "";

const getActionPriority = (action: RowActionItem) => {
	const id = action.id.toLowerCase();
	const label = getActionLabelText(action.label).toLowerCase();
	if (id.includes("edit") || label.includes("edit")) return 0;
	if (action.isDanger || id.includes("delete") || label.includes("delete")) {
		return 100;
	}
	return 50;
};

export const orderRowActions = <TAction extends RowActionItem>(
	actions: TAction[],
) =>
	[...actions].sort((first, second) => {
		const priorityDelta = getActionPriority(first) - getActionPriority(second);
		if (priorityDelta !== 0) return priorityDelta;
		return 0;
	});

export const RowActionsMenu: FC<RowActionsMenuProps> = ({
	actions,
	hasActions,
	label = "Actions",
}) => {
	const { i18n } = useTranslation();
	const isRTL = i18n.dir(i18n.language) === "rtl";
	const [open, setOpen] = useState(false);
	const isLazy = typeof actions === "function";
	if (isLazy ? hasActions === false : actions.length === 0) return null;
	const resolvedActions = isLazy ? (open ? actions() : []) : actions;
	if (!isLazy && resolvedActions.length === 0) return null;
	const orderedActions = open ? orderRowActions(resolvedActions) : [];

	return (
		<DropdownMenu dir={isRTL ? "rtl" : "ltr"} open={open} onOpenChange={setOpen}>
			<DropdownMenuTrigger asChild>
				<RowActionButton
					label={label}
					icon={<Ellipsis aria-hidden="true" />}
					className="focus:outline-none! focus-visible:border-transparent! focus-visible:ring-0!"
					onClick={(event: ReactMouseEvent<HTMLButtonElement>) =>
						event.stopPropagation()
					}
				/>
			</DropdownMenuTrigger>
			<DropdownMenuContent
				align="end"
				collisionPadding={12}
				sideOffset={6}
				onCloseAutoFocus={(event) => event.preventDefault()}
				onClick={(event) => event.stopPropagation()}
				className="z-[2500] max-h-[min(50dvh,360px)] min-w-[208px] max-w-[calc(100vw-24px)] overflow-x-hidden overflow-y-auto overscroll-contain rounded-[16px] border-panel-border bg-panel-surface p-1.5 shadow-2xl"
			>
				{orderedActions.map((action) => (
					<DropdownMenuItem
						key={action.id}
						disabled={action.disabled}
						className={cn(
							"min-h-9 gap-2.5 rounded-[10px] px-2.5 py-2 max-md:min-h-11",
							toneClass(action.color, action.isDanger),
							action.isDanger &&
								"focus:bg-panel-danger/12 focus:text-red-700 dark:focus:text-red-400",
						)}
						onSelect={() => {
							setOpen(false);
							action.onClick?.();
						}}
					>
						{action.icon}
						<span>{action.label}</span>
					</DropdownMenuItem>
				))}
			</DropdownMenuContent>
		</DropdownMenu>
	);
};
