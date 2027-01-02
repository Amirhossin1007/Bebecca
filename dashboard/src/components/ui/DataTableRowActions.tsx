import { buttonVariants } from "components/ui/button";
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuItem,
	DropdownMenuSeparator,
	DropdownMenuSub,
	DropdownMenuSubContent,
	DropdownMenuSubTrigger,
	DropdownMenuTrigger,
} from "components/ui/dropdown-menu";
import { Tooltip, TooltipContent, TooltipTrigger } from "components/ui/tooltip";
import { cn } from "lib/cn";
import { Ellipsis } from "lucide-react";
import {
	type FC,
	Fragment,
	type MouseEvent as ReactMouseEvent,
	type PointerEvent as ReactPointerEvent,
	type ReactElement,
	type ReactNode,
	useState,
} from "react";
import { useTranslation } from "react-i18next";

const toneClass = (color?: string, isDanger?: boolean) => {
	if (isDanger) return "text-red-700 dark:text-red-400";
	return color ? `text-${color.replace(".", "-")}` : undefined;
};

export type RowActionSection =
	| "access"
	| "manage"
	| "inspect"
	| "quota"
	| "lifecycle"
	| "danger";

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
	section?: RowActionSection | string;
	renderSubContent?: (closeMenu: () => void) => ReactNode;
};

type RowActionsMenuProps = {
	actions: RowActionItem[] | (() => RowActionItem[]);
	hasActions?: boolean;
	label?: string;
	nativeTooltip?: boolean;
	sectionPriority?: Record<string, number>;
};

const SECTION_PRIORITY: Record<string, number> = {
	manage: 10,
	access: 20,
	inspect: 30,
	quota: 35,
	lifecycle: 40,
	danger: 90,
};

const getActionLabelText = (label: RowActionItem["label"]) =>
	typeof label === "string" || typeof label === "number" ? String(label) : "";

const resolveActionSection = (action: RowActionItem) => {
	if (action.section) return action.section;
	const id = action.id.toLowerCase();
	const label = getActionLabelText(action.label).toLowerCase();
	if (action.isDanger || id.includes("delete") || label.includes("delete")) {
		return "danger";
	}
	if (id.includes("edit") || label.includes("edit")) return "manage";
	return "default";
};

const getActionPriority = (
	action: RowActionItem,
	priorityMap: Record<string, number> = SECTION_PRIORITY,
) => {
	if (action.section && priorityMap[action.section] !== undefined) {
		return priorityMap[action.section];
	}
	const section = resolveActionSection(action);
	if (priorityMap[section] !== undefined) {
		return priorityMap[section];
	}
	if (section === "manage") return priorityMap.manage ?? 10;
	if (section === "danger") return priorityMap.danger ?? 90;
	return 50;
};

export const orderRowActions = <TAction extends RowActionItem>(
	actions: TAction[],
	priorityMap: Record<string, number> = SECTION_PRIORITY,
) =>
	actions
		.map((action, index) => ({ action, index }))
		.sort((first, second) => {
			const priorityDelta =
				getActionPriority(first.action, priorityMap) -
				getActionPriority(second.action, priorityMap);
			return priorityDelta !== 0 ? priorityDelta : first.index - second.index;
		})
		.map(({ action }) => action);

export const groupRowActions = <TAction extends RowActionItem>(
	actions: TAction[],
): TAction[][] => {
	const groups: TAction[][] = [];
	let currentKey: string | null = null;
	for (const action of actions) {
		const key = resolveActionSection(action);
		if (key !== currentKey || groups.length === 0) {
			groups.push([action]);
			currentKey = key;
		} else {
			groups[groups.length - 1].push(action);
		}
	}
	return groups;
};

const stopPropagation = (event: ReactMouseEvent | ReactPointerEvent) => {
	event.stopPropagation();
};

export const RowActionsMenu: FC<RowActionsMenuProps> = ({
	actions,
	hasActions,
	label = "Actions",
	nativeTooltip = false,
	sectionPriority,
}) => {
	const { i18n } = useTranslation();
	const isRTL = i18n.dir(i18n.language) === "rtl";
	const [open, setOpen] = useState(false);
	const isLazy = typeof actions === "function";
	if (isLazy ? hasActions === false : actions.length === 0) return null;
	const resolvedActions = isLazy ? (open ? actions() : []) : actions;
	if (!isLazy && resolvedActions.length === 0) return null;
	const orderedActions = open
		? orderRowActions(resolvedActions, sectionPriority ?? SECTION_PRIORITY)
		: [];
	const actionGroups = open ? groupRowActions(orderedActions) : [];

	const triggerButton = (
		<button
			type="button"
			aria-label={label}
			title={nativeTooltip ? label : undefined}
			onPointerDown={stopPropagation}
			onMouseDown={stopPropagation}
			onClick={stopPropagation}
			className={cn(
				buttonVariants({ variant: "ghost", size: "icon-sm" }),
				"rounded-[10px] text-panel-text-secondary focus:outline-none! focus-visible:ring-2! focus-visible:ring-panel-accent/60! min-[769px]:hover:bg-panel-elevated min-[769px]:hover:text-panel-text max-md:size-11",
				open && "bg-panel-elevated text-panel-text",
			)}
		>
			<Ellipsis aria-hidden="true" />
		</button>
	);

	const bottomPadding =
		typeof window !== "undefined" && window.innerWidth <= 768 ? 96 : 12;

	return (
		<DropdownMenu
			dir={isRTL ? "rtl" : "ltr"}
			modal={false}
			open={open}
			onOpenChange={setOpen}
		>
			{nativeTooltip ? (
				<DropdownMenuTrigger asChild>{triggerButton}</DropdownMenuTrigger>
			) : (
				<Tooltip open={open ? false : undefined}>
					<TooltipTrigger asChild>
						<DropdownMenuTrigger asChild>{triggerButton}</DropdownMenuTrigger>
					</TooltipTrigger>
					<TooltipContent>{label}</TooltipContent>
				</Tooltip>
			)}
			<DropdownMenuContent
				align="end"
				collisionPadding={{
					top: 12,
					right: 12,
					bottom: bottomPadding,
					left: 12,
				}}
				onCloseAutoFocus={(event) => event.preventDefault()}
				onFocusOutside={(event) => {
					const target = event.target as HTMLElement | null;
					if (!target || target === document.body) {
						event.preventDefault();
					}
				}}
				onPointerDown={stopPropagation}
				onMouseDown={stopPropagation}
				onClick={stopPropagation}
				className="max-h-[min(var(--radix-dropdown-menu-content-available-height,calc(100dvh-24px)),calc(100dvh-24px))] w-max min-w-[min(224px,calc(100vw-24px))] max-w-[calc(100vw-24px)] overflow-x-hidden overflow-y-auto overscroll-contain rounded-[16px] border border-panel-border bg-panel-surface p-1.5 text-panel-text shadow-[0_18px_48px_-12px_rgba(0,0,0,0.45)]"
			>
				{actionGroups.map((group, groupIndex) => (
					<Fragment key={group.map((item) => item.id).join("-")}>
						{groupIndex > 0 ? (
							<DropdownMenuSeparator className="my-1 bg-panel-border/75" />
						) : null}
						{group.map((action) =>
							action.renderSubContent ? (
								<DropdownMenuSub key={action.id}>
									<DropdownMenuSubTrigger
										disabled={action.disabled}
										className="min-h-9 gap-2.5 rounded-[10px] px-2.5 py-1.5 text-[13px] font-medium max-md:min-h-11 max-md:text-sm [&>svg]:size-4 [&>svg]:shrink-0"
									>
										{action.icon}
										<span className="truncate">{action.label}</span>
									</DropdownMenuSubTrigger>
									<DropdownMenuSubContent
										collisionPadding={{
											top: 12,
											right: 12,
											bottom: bottomPadding,
											left: 12,
										}}
										className="max-h-[min(var(--radix-dropdown-menu-content-available-height,calc(100dvh-24px)),calc(100dvh-24px))] w-max min-w-[220px] max-w-[calc(100vw-24px)] overflow-x-hidden overflow-y-auto overscroll-contain rounded-[16px] border border-panel-border bg-panel-surface p-1.5 text-panel-text shadow-[0_18px_48px_-12px_rgba(0,0,0,0.45)]"
									>
										{action.renderSubContent(() => setOpen(false))}
									</DropdownMenuSubContent>
								</DropdownMenuSub>
							) : (
								<DropdownMenuItem
									key={action.id}
									disabled={action.disabled}
									className={cn(
										"min-h-9 gap-2.5 rounded-[10px] px-2.5 py-1.5 text-[13px] font-medium transition-[background-color,color,transform] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] active:scale-[0.99] max-md:min-h-11 max-md:text-sm [&>svg]:size-4 [&>svg]:shrink-0",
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
									<span className="truncate">{action.label}</span>
								</DropdownMenuItem>
							),
						)}
					</Fragment>
				))}
			</DropdownMenuContent>
		</DropdownMenu>
	);
};
