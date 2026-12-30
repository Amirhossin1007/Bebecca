import {
	type DataTableRowAction,
	type RowActionItem,
	RowActionsMenu,
} from "components/ui";
import {
	DropdownMenu,
	DropdownMenuContent,
	DropdownMenuItem,
	DropdownMenuSeparator,
	DropdownMenuTrigger,
} from "components/ui/dropdown-menu";
import { RowActionButton } from "components/ui/row-actions";
import { toast } from "components/ui/sonner";
import { useDashboard } from "contexts/DashboardContext";
import { cn } from "lib/cn";
import {
	Check,
	Copy,
	Download,
	Eye,
	FileCode2,
	Link2,
	LoaderCircle,
	Pencil,
	QrCode,
} from "lucide-react";
import { type FC, memo, useCallback, useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import {
	type AdminSubscriptionInfo,
	downloadTextFile,
	fetchAdminSubscriptionFormat,
	fetchAdminSubscriptionInfo,
	type SubscriptionFormatId,
} from "service/userSubscription";
import type { User, UserListItem } from "types/User";
import { copyTextToClipboard } from "utils/clipboard";
import { generateUserLinks } from "utils/userLinks";

export const USER_MENU_SECTION_PRIORITY: Record<string, number> = {
	access: 10,
	inspect: 20,
	manage: 30,
	lifecycle: 40,
	danger: 90,
};

export const toMenuItems = (
	actions: DataTableRowAction<UserListItem>[],
	row: UserListItem,
): RowActionItem[] =>
	actions.map((action) => ({
		id: action.id,
		label: action.label,
		icon: action.icon,
		color: action.color,
		isDanger: action.isDanger,
		section: action.section,
		disabled:
			typeof action.disabled === "function"
				? action.disabled(row)
				: action.disabled,
		onClick: action.onClick ? () => action.onClick?.(row) : undefined,
	}));

type ActionButtonsUser = User | UserListItem;

const EMPTY_MENU_ACTIONS: RowActionItem[] = [];

type UserRowActionButtonsProps = {
	user: ActionButtonsUser;
	onViewDetails?: (user: UserListItem) => void;
	onEdit?: () => void;
	onEditUser?: (user: UserListItem) => void;
	isRTL?: boolean;
	menuActions?: RowActionItem[];
	buildMenuActions?: (user: UserListItem) => RowActionItem[];
	hasMenuActions?: boolean;
	menuOnly?: boolean;
};

const formatLink = (link?: string | null) => {
	if (!link) return "";
	return link.startsWith("/") ? window.location.origin + link : link;
};

const QUICK_COPY_FORMATS: ReadonlyArray<{
	id: SubscriptionFormatId;
	labelKey: string;
	fallback: string;
}> = [
	{ id: "links", labelKey: "qrHub.format.links", fallback: "Config URIs" },
	{
		id: "links-base64",
		labelKey: "qrHub.format.base64",
		fallback: "Base64",
	},
	{
		id: "xray-json",
		labelKey: "qrHub.format.xrayJson",
		fallback: "Xray JSON",
	},
	{ id: "sing-box", labelKey: "qrHub.format.singBox", fallback: "Sing-box" },
	{
		id: "clash-meta",
		labelKey: "qrHub.format.clashMeta",
		fallback: "Clash Meta",
	},
	{ id: "clash", labelKey: "qrHub.format.clash", fallback: "Clash" },
	{ id: "outline", labelKey: "qrHub.format.outline", fallback: "Outline" },
	{ id: "happ", labelKey: "qrHub.format.happ", fallback: "Happ" },
	{ id: "incy", labelKey: "qrHub.format.incy", fallback: "Incy" },
];

const QUICK_DOWNLOAD_FORMATS: ReadonlyArray<{
	id: SubscriptionFormatId;
	labelKey: string;
	fallback: string;
}> = [
	{ id: "xray-json", labelKey: "qrHub.format.xrayJson", fallback: "Xray JSON" },
	{ id: "sing-box", labelKey: "qrHub.format.singBox", fallback: "Sing-box" },
	{
		id: "clash-meta",
		labelKey: "qrHub.format.clashMeta",
		fallback: "Clash Meta",
	},
	{ id: "openvpn", labelKey: "qrHub.format.openvpn", fallback: "OpenVPN" },
	{
		id: "wireguard",
		labelKey: "qrHub.format.wireguard",
		fallback: "WireGuard",
	},
	{
		id: "amneziawg",
		labelKey: "qrHub.format.amneziawg",
		fallback: "AmneziaWG",
	},
];

const QuickFormatDropdown: FC<{
	user: ActionButtonsUser;
	isRTL?: boolean;
}> = ({ user, isRTL }) => {
	const { t } = useTranslation();
	const linkTemplates = useDashboard((state) => state.linkTemplates);
	const [open, setOpen] = useState(false);
	const [loadingInfo, setLoadingInfo] = useState(false);
	const [busyFormat, setBusyFormat] = useState<string | null>(null);
	const [subInfo, setSubInfo] = useState<AdminSubscriptionInfo | null>(null);

	const loadInfo = useCallback(async () => {
		if (subInfo || loadingInfo) return;
		setLoadingInfo(true);
		try {
			const data = await fetchAdminSubscriptionInfo(user.username);
			setSubInfo(data);
		} catch {
			setSubInfo(null);
		} finally {
			setLoadingInfo(false);
		}
	}, [loadingInfo, subInfo, user.username]);

	const handleOpenChange = (next: boolean) => {
		setOpen(next);
		if (next) {
			void loadInfo();
		}
	};

	const availableSet = subInfo ? new Set(subInfo.available_formats) : null;

	const visibleCopyFormats = availableSet
		? QUICK_COPY_FORMATS.filter((item) => availableSet.has(item.id))
		: QUICK_COPY_FORMATS.slice(0, 1);

	const visibleDownloadFormats = availableSet
		? QUICK_DOWNLOAD_FORMATS.filter((item) => availableSet.has(item.id))
		: [];

	const handleCopyFormat = async (format: SubscriptionFormatId) => {
		setBusyFormat(`copy-${format}`);
		try {
			if (format === "links" && !subInfo) {
				const fallbackLinks = generateUserLinks(user, linkTemplates);
				if (fallbackLinks.length > 0) {
					await copyTextToClipboard(fallbackLinks.join("\n"));
					toast.success(t("usersTable.configsCopied"), { duration: 1800 });
					setOpen(false);
					return;
				}
			}
			const result = await fetchAdminSubscriptionFormat(user.username, format);
			if (!result.text.trim()) {
				toast.error(t("userDialog.links.noConfigs"), { duration: 1800 });
				return;
			}
			await copyTextToClipboard(result.text);
			toast.success(t("copied"), { duration: 1800 });
			setOpen(false);
		} catch {
			toast.error(t("usersTable.copyFailed"), { duration: 1800 });
		} finally {
			setBusyFormat(null);
		}
	};

	const handleDownloadFormat = async (format: SubscriptionFormatId) => {
		setBusyFormat(`dl-${format}`);
		try {
			const result = await fetchAdminSubscriptionFormat(user.username, format);
			downloadTextFile(result.text, result.filename, result.contentType);
			setOpen(false);
		} catch {
			toast.error(t("error"), { duration: 1800 });
		} finally {
			setBusyFormat(null);
		}
	};

	return (
		<DropdownMenu
			dir={isRTL ? "rtl" : "ltr"}
			modal={false}
			open={open}
			onOpenChange={handleOpenChange}
		>
			<DropdownMenuTrigger asChild>
				<RowActionButton
					nativeTooltip
					label={t("qrHub.quickFormats")}
					icon={<FileCode2 aria-hidden="true" />}
				/>
			</DropdownMenuTrigger>
			<DropdownMenuContent
				align="end"
				sideOffset={4}
				collisionPadding={12}
				onCloseAutoFocus={(event) => event.preventDefault()}
				onClick={(event) => event.stopPropagation()}
				className="z-[2500] max-h-[min(360px,calc(100dvh-24px))] w-max min-w-[200px] overflow-y-auto overscroll-contain rounded-[14px] border border-panel-border bg-panel-surface p-1.5 text-panel-text shadow-[0_18px_48px_-12px_rgba(0,0,0,0.45)]"
			>
				{loadingInfo && !subInfo ? (
					<div className="flex items-center justify-center gap-2 px-3 py-3 text-xs text-panel-text-muted">
						<LoaderCircle
							aria-hidden="true"
							className="size-3.5 animate-spin"
						/>
						<span>{t("loading")}</span>
					</div>
				) : visibleCopyFormats.length === 0 &&
					visibleDownloadFormats.length === 0 ? (
					<div className="px-3 py-2.5 text-xs text-panel-text-muted">
						{t("userDialog.links.noConfigs")}
					</div>
				) : (
					<>
						{visibleCopyFormats.map((item) => (
							<DropdownMenuItem
								key={`copy-${item.id}`}
								disabled={busyFormat !== null}
								onSelect={(event) => {
									event.preventDefault();
									void handleCopyFormat(item.id);
								}}
								className="min-h-8 gap-2 rounded-[9px] px-2.5 py-1.5 text-xs font-medium max-md:min-h-11 [&>svg]:size-3.5 [&>svg]:shrink-0"
							>
								{busyFormat === `copy-${item.id}` ? (
									<LoaderCircle aria-hidden="true" className="animate-spin" />
								) : (
									<Copy aria-hidden="true" />
								)}
								<span className="truncate">
									{t(item.labelKey, item.fallback)}
								</span>
							</DropdownMenuItem>
						))}
						{visibleDownloadFormats.length > 0 ? (
							<>
								<DropdownMenuSeparator className="my-1 bg-panel-border/75" />
								{visibleDownloadFormats.map((item) => (
									<DropdownMenuItem
										key={`dl-${item.id}`}
										disabled={busyFormat !== null}
										onSelect={(event) => {
											event.preventDefault();
											void handleDownloadFormat(item.id);
										}}
										className="min-h-8 gap-2 rounded-[9px] px-2.5 py-1.5 text-xs font-medium max-md:min-h-11 [&>svg]:size-3.5 [&>svg]:shrink-0"
									>
										{busyFormat === `dl-${item.id}` ? (
											<LoaderCircle
												aria-hidden="true"
												className="animate-spin"
											/>
										) : (
											<Download aria-hidden="true" />
										)}
										<span className="truncate">
											{t(item.labelKey, item.fallback)}
										</span>
									</DropdownMenuItem>
								))}
							</>
						) : null}
					</>
				)}
			</DropdownMenuContent>
		</DropdownMenu>
	);
};

const UserRowActionButtonsInner: FC<UserRowActionButtonsProps> = ({
	user,
	onViewDetails,
	onEdit,
	onEditUser,
	isRTL,
	menuActions,
	buildMenuActions,
	hasMenuActions,
	menuOnly = false,
}) => {
	const { t } = useTranslation();
	const setQRCode = useDashboard((state) => state.setQRCode);
	const setSubLink = useDashboard((state) => state.setSubLink);
	const linkTemplates = useDashboard((state) => state.linkTemplates);

	const subscriptionLink = formatLink(user.subscription_url);

	const [copied, setCopied] = useState(false);

	useEffect(() => {
		if (!copied) return undefined;
		const timer = window.setTimeout(() => setCopied(false), 1200);
		return () => window.clearTimeout(timer);
	}, [copied]);

	return (
		<div
			role="toolbar"
			aria-label={t("actions")}
			dir={isRTL ? "rtl" : "ltr"}
			onClick={(event) => {
				event.preventDefault();
				event.stopPropagation();
			}}
			onKeyDown={(event) => {
				event.stopPropagation();
			}}
			className={cn(
				"m-0 flex flex-row flex-nowrap items-center justify-end gap-0.5 border-0 p-0",
			)}
		>
			{!menuOnly && (
				<>
					<RowActionButton
						nativeTooltip
						label={copied ? t("copied") : t("usersTable.copyLink")}
						icon={
							copied ? (
								<Check
									aria-hidden="true"
									className="text-green-700 dark:text-panel-success"
								/>
							) : (
								<Link2 aria-hidden="true" />
							)
						}
						disabled={!subscriptionLink}
						className={
							copied
								? "text-green-700 bg-green-600/12 dark:text-panel-success dark:bg-panel-success/12 min-[769px]:hover:bg-green-600/18 min-[769px]:hover:text-green-700 dark:min-[769px]:hover:bg-panel-success/18 dark:min-[769px]:hover:text-panel-success"
								: undefined
						}
						onClick={() => {
							void copyTextToClipboard(subscriptionLink)
								.then(() => {
									setCopied(true);
									toast.success(t("usersTable.subscriptionCopied"), {
										duration: 1800,
									});
								})
								.catch(() =>
									toast.error(t("usersTable.copyFailed"), { duration: 1800 }),
								);
						}}
					/>
					<QuickFormatDropdown user={user} isRTL={isRTL} />
					<RowActionButton
						nativeTooltip
						label={t("usersTable.qrCode")}
						icon={<QrCode aria-hidden="true" />}
						onClick={() => {
							const links = generateUserLinks(user, linkTemplates);
							setQRCode(links, user.username);
							setSubLink(subscriptionLink);
						}}
					/>
					{onViewDetails && (
						<RowActionButton
							nativeTooltip
							label={t("usersTable.viewDetails")}
							icon={<Eye aria-hidden="true" />}
							onClick={() => onViewDetails(user as UserListItem)}
						/>
					)}
					{(onEdit || onEditUser) && (
						<RowActionButton
							nativeTooltip
							label={t("userDialog.editUser")}
							icon={<Pencil aria-hidden="true" />}
							onClick={() => {
								if (onEdit) {
									onEdit();
								} else {
									onEditUser?.(user as UserListItem);
								}
							}}
						/>
					)}
				</>
			)}
			{(buildMenuActions
				? hasMenuActions !== false
				: Boolean(menuActions && menuActions.length > 0)) && (
				<RowActionsMenu
					nativeTooltip
					sectionPriority={USER_MENU_SECTION_PRIORITY}
					actions={
						buildMenuActions
							? () => buildMenuActions(user as UserListItem)
							: (menuActions ?? EMPTY_MENU_ACTIONS)
					}
					hasActions={hasMenuActions}
					label={t("actions")}
				/>
			)}
		</div>
	);
};

export const UserRowActionButtons = memo(UserRowActionButtonsInner);
