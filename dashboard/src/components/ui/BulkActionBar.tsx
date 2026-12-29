import { Button } from "components/ui/button";
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuItem,
	DropdownMenuTrigger,
} from "components/ui/dropdown-menu";
import { cn } from "lib/cn";
import { MoreHorizontal, X } from "lucide-react";
import type {
	ComponentPropsWithoutRef,
	FC,
	PropsWithChildren,
	ReactNode,
} from "react";
import { useTranslation } from "react-i18next";
import { formatLocalizedNumber, isPersianLanguage } from "utils/userFormatting";

export type BulkActionCapsuleItem = {
	id: string;
	label: string;
	icon?: ReactNode;
	onClick: () => void;
	disabled?: boolean;
	disabledReason?: string;
	destructive?: boolean;
};

type BulkActionBarProps = PropsWithChildren<
	ComponentPropsWithoutRef<"div"> & {
		selectedCount: number;
		onClear?: () => void;
		selectedLabel?: ReactNode;
		hidden?: boolean;
		lockNote?: ReactNode;
		primaryAction?: ReactNode;
		menuActions?: BulkActionCapsuleItem[];
	}
>;

export const BulkActionBar: FC<BulkActionBarProps> = ({
	selectedCount,
	onClear,
	selectedLabel,
	hidden = false,
	lockNote,
	primaryAction,
	menuActions,
	children,
	className,
	...props
}) => {
	const { t, i18n } = useTranslation();
	const lang = i18n.resolvedLanguage || i18n.language || "en";
	const isFa = isPersianLanguage(lang);
	const numericClass = isFa
		? "[font-variant-numeric:normal] [font-feature-settings:normal]"
		: "rb-tabular tabular-nums";
	const isRTL = i18n.dir(i18n.language) === "rtl";
	const isVisible = selectedCount > 0 && !hidden;
	const hasMenuActions = Boolean(menuActions && menuActions.length > 0);
	const useCapsuleLayout = Boolean(primaryAction || hasMenuActions);

	return (
		<div
			data-slot="bulk-action-bar"
			data-visible={isVisible ? "true" : undefined}
			aria-hidden={!isVisible}
			inert={!isVisible || undefined}
			{...props}
			className={cn(
				"pointer-events-none fixed inset-x-3 bottom-[calc(env(safe-area-inset-bottom,0px)+var(--rb-mobile-dock-height,84px))] z-40 flex justify-center transition-[opacity,transform] duration-200 ease-[cubic-bezier(0.23,1,0.32,1)] motion-reduce:transition-none min-[769px]:start-[calc(var(--rb-sidebar-offset,_0px)_+_16px)] min-[769px]:end-4 min-[769px]:bottom-[calc(env(safe-area-inset-bottom,0px)+16px)]",
				isVisible ? "translate-y-0 opacity-100" : "translate-y-3 opacity-0",
				className,
			)}
		>
			<div
				dir={isRTL ? "rtl" : "ltr"}
				className={cn(
					"flex max-w-full flex-wrap items-center gap-1.5 border border-panel-border-strong bg-panel-surface shadow-[0_16px_40px_-12px_rgba(0,0,0,0.42)]",
					isVisible ? "pointer-events-auto" : "pointer-events-none",
					useCapsuleLayout
						? "rounded-full px-3 py-1.5 max-md:rounded-[20px] max-md:px-3 max-md:py-2"
						: "w-full justify-between gap-3 rounded-[20px] px-4 py-3 md:px-5 md:py-3.5",
				)}
			>
				{useCapsuleLayout ? (
					<>
						<span
							className={cn(
								"px-1.5 text-xs font-semibold text-panel-text sm:text-[13px]",
								numericClass,
							)}
						>
							{selectedLabel ??
								t("usersTable.selectedCount", {
									count: formatLocalizedNumber(selectedCount, lang, {
										useGrouping: false,
									}),
								})}
						</span>
						{lockNote ? (
							<span className="hidden items-center rounded-full bg-orange-500/12 px-2 py-0.5 text-[11px] font-medium text-orange-700 dark:bg-panel-warning/15 dark:text-panel-warning sm:inline-flex">
								{lockNote}
							</span>
						) : null}
						{(primaryAction || hasMenuActions) && (
							<span
								aria-hidden="true"
								className="mx-0.5 h-4 w-px shrink-0 bg-panel-border/75"
							/>
						)}
						{primaryAction}
						{hasMenuActions ? (
							<DropdownMenu dir={isRTL ? "rtl" : "ltr"} modal={false}>
								<DropdownMenuTrigger asChild>
									<Button
										type="button"
										variant="ghost"
										size="icon-sm"
										aria-label={t("usersTable.moreActions")}
										title={t("usersTable.moreActions")}
										className="rounded-full text-panel-text-secondary min-[769px]:hover:bg-panel-elevated min-[769px]:hover:text-panel-text max-md:size-11"
									>
										<MoreHorizontal aria-hidden="true" className="size-4" />
									</Button>
								</DropdownMenuTrigger>
								<DropdownMenuContent
									align="center"
									side="top"
									sideOffset={8}
									collisionPadding={12}
									onCloseAutoFocus={(event) => event.preventDefault()}
									className="z-[2500] min-w-[220px] max-w-[calc(100vw-24px)] rounded-[16px] border border-panel-border bg-panel-surface p-1.5 text-panel-text shadow-[0_18px_48px_-12px_rgba(0,0,0,0.45)]"
								>
									{menuActions?.map((action) => (
										<DropdownMenuItem
											key={action.id}
											disabled={action.disabled}
											title={
												action.disabled ? action.disabledReason : undefined
											}
											onSelect={() => action.onClick()}
											className={cn(
												"flex min-h-9 flex-col items-start gap-0.5 rounded-[10px] px-2.5 py-1.5 text-[13px] font-medium max-md:min-h-11",
												action.destructive &&
													"text-red-700 focus:bg-panel-danger/12 focus:text-red-700 dark:text-red-400 dark:focus:text-red-400",
											)}
										>
											<span className="flex w-full items-center gap-2 [&>svg]:size-4 [&>svg]:shrink-0">
												{action.icon}
												<span className="truncate">{action.label}</span>
											</span>
											{action.disabled && action.disabledReason ? (
												<span className="ps-6 text-[11px] font-normal text-panel-text-muted">
													{action.disabledReason}
												</span>
											) : null}
										</DropdownMenuItem>
									))}
								</DropdownMenuContent>
							</DropdownMenu>
						) : null}
						{onClear ? (
							<>
								<span
									aria-hidden="true"
									className="mx-0.5 h-4 w-px shrink-0 bg-panel-border/75"
								/>
								<Button
									type="button"
									variant="ghost"
									size="icon-sm"
									onClick={onClear}
									aria-label={t("clear")}
									title={t("clear")}
									className="rounded-full text-panel-text-muted min-[769px]:hover:bg-panel-elevated min-[769px]:hover:text-panel-text max-md:size-11"
								>
									<X aria-hidden="true" className="size-4" />
								</Button>
							</>
						) : null}
					</>
				) : (
					<>
						<div className="flex flex-row items-center gap-3">
							<p
								className={cn(
									"text-sm font-semibold text-panel-text",
									numericClass,
								)}
							>
								{selectedLabel ??
									t("usersTable.selectedCount", {
										count: formatLocalizedNumber(selectedCount, lang, {
											useGrouping: false,
										}),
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
					</>
				)}
			</div>
		</div>
	);
};
