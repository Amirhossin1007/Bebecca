import { DeleteConfirmDialog } from "components/dialogs/ConfirmDialog";
import {
	type DataTableColumn,
	type DataTableRowAction,
	RowActionsMenu,
} from "components/ui";
import { Button } from "components/ui/button";
import { Checkbox } from "components/ui/checkbox";
import { toast } from "components/ui/sonner";
import { UserUsageBar } from "components/users";
import { cn } from "lib/cn";
import {
	Check,
	ChevronDown,
	Link2,
	Pencil,
	QrCode,
	Trash2,
} from "lucide-react";
import { type FC, memo, useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import type { UserListItem } from "types/User";
import { copyTextToClipboard } from "utils/clipboard";
import { generateUserLinks } from "utils/userLinks";
import { ExpandReveal } from "./ExpandReveal";
import { toMenuItems } from "./UserRowActionButtons";
import {
	formatUsernamePreview,
	MobileUserOnlineDot,
	UserStatusLabel,
} from "./UserTableCells";

type UserMobileCardProps = {
	user: UserListItem;
	columns: DataTableColumn<UserListItem>[];
	selected: boolean;
	expanded: boolean;
	canViewTraffic: boolean;
	linkTemplates?: Record<string, string[]>;
	rowActions?: DataTableRowAction<UserListItem>[];
	getRowActions?: (user: UserListItem) => DataTableRowAction<UserListItem>[];
	canEdit?: boolean;
	canDelete?: boolean;
	onSelectChange: (username: string, checked: boolean) => void;
	onToggleExpand: (username: string) => void;
	onEdit?: (user: UserListItem) => void;
	onDelete?: (user: UserListItem) => Promise<void>;
	onOpenQr: (links: string[], subLink: string, username: string) => void;
};

const formatLink = (link?: string | null) => {
	if (!link) return "";
	return link.startsWith("/") ? window.location.origin + link : link;
};

const UserMobileCardInner: FC<UserMobileCardProps> = ({
	user,
	columns,
	selected,
	expanded,
	canViewTraffic,
	linkTemplates,
	rowActions,
	getRowActions,
	canEdit,
	canDelete,
	onSelectChange,
	onToggleExpand,
	onEdit,
	onDelete,
	onOpenQr,
}) => {
	const { t } = useTranslation();
	const [copiedSub, setCopiedSub] = useState(false);

	useEffect(() => {
		if (!copiedSub) return undefined;
		const timer = window.setTimeout(() => setCopiedSub(false), 1200);
		return () => window.clearTimeout(timer);
	}, [copiedSub]);

	const detailColumns = useMemo(
		() =>
			columns.filter(
				(column) => column.id !== "username" && column.mobileVisible !== false,
			),
		[columns],
	);
	const subscriptionLink = formatLink(user.subscription_url);
	const canTriggerEdit = Boolean(onEdit && (canEdit ?? true));
	const canTriggerDelete = Boolean(onDelete && (canDelete ?? true));

	return (
		<article
			data-slot="user-mobile-card"
			data-selected={selected ? "true" : undefined}
			data-expanded={expanded ? "true" : undefined}
			className={cn(
				"overflow-hidden rounded-[20px] border bg-panel-surface transition-[border-color,background-color] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)]",
				selected
					? "border-panel-accent bg-panel-accent/[0.04]"
					: expanded
						? "border-panel-border-strong"
						: "border-panel-border",
			)}
		>
			<div className="flex items-center gap-1 ps-1.5 pe-1.5 py-1.5">
				<label className="flex size-11 shrink-0 cursor-pointer touch-manipulation items-center justify-center rounded-[12px]">
					<Checkbox
						checked={selected}
						onCheckedChange={(checked) =>
							onSelectChange(user.username, checked === true)
						}
						aria-label={t("selectRow")}
					/>
				</label>

				<button
					type="button"
					aria-expanded={expanded}
					onClick={() => onToggleExpand(user.username)}
					className="flex min-h-11 min-w-0 flex-1 cursor-pointer touch-manipulation items-center justify-between gap-2.5 rounded-[12px] px-1.5 py-2 text-start select-none active:scale-[0.99] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-panel-accent"
				>
					<div className="flex min-w-0 flex-1 flex-col items-start gap-1">
						<div className="flex max-w-full min-w-0 items-center gap-1.5">
							<MobileUserOnlineDot user={user} />
							<span
								dir="ltr"
								className="min-w-0 truncate text-sm font-semibold text-panel-text [unicode-bidi:isolate]"
							>
								{formatUsernamePreview(user.username)}
							</span>
						</div>
						<div className="flex max-w-full min-w-0 items-center gap-1.5">
							<UserStatusLabel status={user.status} className="text-xs" />
							{user.service_name ? (
								<span className="truncate text-xs text-panel-text-muted">
									· {user.service_name}
								</span>
							) : null}
						</div>
					</div>

					<div className="flex shrink-0 items-center gap-2">
						{canViewTraffic && (
							<div className="w-[108px] shrink-0">
								<UserUsageBar
									variant="compact"
									used={user.used_traffic}
									total={user.data_limit}
									unlimitedLabel={t("unlimited")}
								/>
							</div>
						)}
						<ChevronDown
							aria-hidden="true"
							className={cn(
								"size-4 shrink-0 text-panel-text-muted transition-transform duration-150 ease-[cubic-bezier(0.23,1,0.32,1)]",
								expanded && "rotate-180",
							)}
						/>
					</div>
				</button>

				<div className="shrink-0">
					<RowActionsMenu
						actions={() =>
							toMenuItems(
								getRowActions ? getRowActions(user) : (rowActions ?? []),
								user,
							)
						}
						hasActions={
							getRowActions ? true : Boolean(rowActions && rowActions.length > 0)
						}
						label={t("actions")}
					/>
				</div>
			</div>

			<ExpandReveal open={expanded}>
				<div className="border-t border-panel-border bg-panel-elevated/30 px-4 py-3.5">
					<div className="grid grid-cols-2 gap-x-4 gap-y-3">
						<div className="col-span-2 flex min-w-0 flex-col gap-0.5">
							<span className="text-start text-xs font-medium text-panel-text-muted">
								{t("username")}
							</span>
							<p className="min-w-0 text-start text-sm font-semibold break-all text-panel-text">
								<span dir="ltr" className="inline-block [unicode-bidi:isolate]">
									{user.username}
								</span>
							</p>
						</div>

						{detailColumns.map((column) => (
							<div
								key={column.id}
								className={cn(
									"flex min-w-0 flex-col gap-0.5",
									(column.id === "speed" || column.id === "tags") &&
										"col-span-2",
								)}
							>
								<span className="truncate text-start text-xs font-medium text-panel-text-muted">
									{column.mobileMetaLabel ?? column.mobileLabel ?? column.header}
								</span>
								<div className="min-w-0 text-start text-sm text-panel-text">
									{column.mobileDetailCell?.(user) ?? column.cell?.(user)}
								</div>
							</div>
						))}
					</div>

					<div className="mt-3.5 flex flex-wrap items-center gap-2 border-t border-panel-border pt-3">
						<Button
							variant="outline"
							size="sm"
							disabled={!subscriptionLink}
							onClick={() => {
								void copyTextToClipboard(subscriptionLink)
									.then(() => {
										setCopiedSub(true);
										toast.success(t("usersTable.subscriptionCopied"), {
											duration: 1800,
										});
									})
									.catch(() =>
										toast.error(t("usersTable.copyFailed"), { duration: 1800 }),
									);
							}}
							className="min-h-11 flex-1 rounded-[12px]"
						>
							{copiedSub ? (
								<Check
									aria-hidden="true"
									className="size-4 text-emerald-700 dark:text-emerald-400"
								/>
							) : (
								<Link2 aria-hidden="true" className="size-4" />
							)}
							<span>{copiedSub ? t("copied") : t("usersTable.copyLink")}</span>
						</Button>

						<Button
							variant="outline"
							size="sm"
							onClick={() => {
								const links = generateUserLinks(user, linkTemplates);
								onOpenQr(links, subscriptionLink, user.username);
							}}
							className="min-h-11 rounded-[12px] px-3"
							aria-label={t("usersTable.qrCode")}
						>
							<QrCode aria-hidden="true" className="size-4" />
						</Button>

						{canTriggerEdit && (
							<Button
								variant="outline"
								size="sm"
								onClick={() => onEdit?.(user)}
								className="min-h-11 rounded-[12px] px-3"
								aria-label={t("userDialog.editUser")}
							>
								<Pencil aria-hidden="true" className="size-4" />
							</Button>
						)}

						{canTriggerDelete && (
							<DeleteConfirmDialog
								description={t("deleteUser.prompt", {
									username: user.username,
								})}
								onConfirm={() => onDelete?.(user) ?? Promise.resolve()}
							>
								<Button
									variant="outline"
									size="sm"
									aria-label={t("deleteUser.title")}
									className="min-h-11 rounded-[12px] border-destructive/40 px-3 text-red-700 dark:text-red-400"
								>
									<Trash2 aria-hidden="true" className="size-4" />
								</Button>
							</DeleteConfirmDialog>
						)}
					</div>
				</div>
			</ExpandReveal>
		</article>
	);
};

export const UserMobileCard = memo(UserMobileCardInner);
