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
	Shield,
} from "lucide-react";
import { type FC, memo, useCallback, useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import {
	type AdminSubscriptionInfo,
	downloadTextFile,
	fetchAdminSubscriptionFormat,
	fetchAdminSubscriptionInfo,
	getCachedSubscriptionFormat,
	getCachedSubscriptionInfo,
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

const formatLink = (link?: string | null) => {
	if (!link) return "";
	return link.startsWith("/") ? window.location.origin + link : link;
};

const TEXT_FORMATS: ReadonlyArray<{
	id: SubscriptionFormatId;
	labelKey: string;
	fallback: string;
	downloadable: boolean;
}> = [
	{
		id: "links",
		labelKey: "qrHub.format.links",
		fallback: "Config URIs",
		downloadable: false,
	},
	{
		id: "links-base64",
		labelKey: "qrHub.format.base64",
		fallback: "Base64",
		downloadable: false,
	},
	{
		id: "xray-json",
		labelKey: "qrHub.format.xrayJson",
		fallback: "Xray JSON",
		downloadable: true,
	},
	{
		id: "sing-box",
		labelKey: "qrHub.format.singBox",
		fallback: "Sing-box",
		downloadable: true,
	},
	{
		id: "clash-meta",
		labelKey: "qrHub.format.clashMeta",
		fallback: "Clash Meta",
		downloadable: true,
	},
	{
		id: "clash",
		labelKey: "qrHub.format.clash",
		fallback: "Clash",
		downloadable: true,
	},
	{
		id: "outline",
		labelKey: "qrHub.format.outline",
		fallback: "Outline",
		downloadable: false,
	},
	{
		id: "shadowrocket",
		labelKey: "qrHub.format.shadowrocket",
		fallback: "Shadowrocket",
		downloadable: false,
	},
];

const VPN_PROTOCOL_META: ReadonlyArray<{
	id: "openvpn" | "wireguard" | "amneziawg";
	labelKey: string;
	fallback: string;
}> = [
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

export const FormatMenuItems: FC<{
	user: ActionButtonsUser;
	onDone?: () => void;
}> = ({ user, onDone }) => {
	const { t } = useTranslation();
	const linkTemplates = useDashboard((state) => state.linkTemplates);
	const setQRCode = useDashboard((state) => state.setQRCode);
	const setSubLink = useDashboard((state) => state.setSubLink);
	const [subInfo, setSubInfo] = useState<AdminSubscriptionInfo | null>(() =>
		getCachedSubscriptionInfo(user.username),
	);
	const [loadingInfo, setLoadingInfo] = useState(
		() => !getCachedSubscriptionInfo(user.username),
	);
	const [busyKey, setBusyKey] = useState<string | null>(null);

	useEffect(() => {
		let mounted = true;
		const cached = getCachedSubscriptionInfo(user.username);
		if (cached) {
			setSubInfo(cached);
			setLoadingInfo(false);
			for (const fmt of cached.available_formats) {
				if (TEXT_FORMATS.some((item) => item.id === fmt)) {
					void fetchAdminSubscriptionFormat(user.username, fmt).catch(() => {});
				}
			}
			return () => {
				mounted = false;
			};
		}
		setLoadingInfo(true);
		fetchAdminSubscriptionInfo(user.username)
			.then((data) => {
				if (!mounted) return;
				setSubInfo(data);
				setLoadingInfo(false);
				for (const fmt of data.available_formats) {
					if (TEXT_FORMATS.some((item) => item.id === fmt)) {
						void fetchAdminSubscriptionFormat(user.username, fmt).catch(
							() => {},
						);
					}
				}
			})
			.catch(() => {
				if (mounted) {
					setSubInfo(null);
					setLoadingInfo(false);
				}
			});
		return () => {
			mounted = false;
		};
	}, [user.username]);

	const copyFormat = useCallback(
		(format: SubscriptionFormatId) => {
			const cached = getCachedSubscriptionFormat(user.username, format);
			if (cached?.text.trim()) {
				void copyTextToClipboard(cached.text)
					.then(() => {
						toast.success(
							format === "links" ? t("usersTable.configsCopied") : t("copied"),
							{ duration: 1600 },
						);
						onDone?.();
					})
					.catch(() =>
						toast.error(t("usersTable.copyFailed"), { duration: 1800 }),
					);
				return;
			}
			if (format === "links") {
				const fallbackLinks = generateUserLinks(user, linkTemplates);
				if (fallbackLinks.length > 0) {
					void copyTextToClipboard(fallbackLinks.join("\n"))
						.then(() => {
							toast.success(t("usersTable.configsCopied"), { duration: 1600 });
							onDone?.();
						})
						.catch(() =>
							toast.error(t("usersTable.copyFailed"), { duration: 1800 }),
						);
					return;
				}
			}
			setBusyKey(`copy-${format}`);
			fetchAdminSubscriptionFormat(user.username, format)
				.then((result) => {
					if (!result.text.trim()) {
						toast.error(t("userDialog.links.noConfigs"), { duration: 1800 });
						return;
					}
					return copyTextToClipboard(result.text).then(() => {
						toast.success(
							format === "links" ? t("usersTable.configsCopied") : t("copied"),
							{ duration: 1600 },
						);
						onDone?.();
					});
				})
				.catch(() =>
					toast.error(t("usersTable.copyFailed"), { duration: 1800 }),
				)
				.finally(() => setBusyKey(null));
		},
		[linkTemplates, onDone, t, user],
	);

	const downloadFormat = useCallback(
		(format: SubscriptionFormatId, host?: string) => {
			const key = `dl-${format}-${host ?? ""}`;
			setBusyKey(key);
			fetchAdminSubscriptionFormat(user.username, format, { host })
				.then((result) => {
					downloadTextFile(result.text, result.filename, result.contentType);
					onDone?.();
				})
				.catch(() => toast.error(t("error"), { duration: 1800 }))
				.finally(() => setBusyKey(null));
		},
		[onDone, t, user.username],
	);

	const openVpnTab = () => {
		const links = generateUserLinks(user, linkTemplates);
		setQRCode(links, user.username, "vpn");
		setSubLink(formatLink(user.subscription_url));
		onDone?.();
	};

	const availableSet = subInfo ? new Set(subInfo.available_formats) : null;
	const visibleTextFormats = availableSet
		? TEXT_FORMATS.filter((item) => availableSet.has(item.id))
		: TEXT_FORMATS.slice(0, 1);

	const vpnEntries = subInfo
		? VPN_PROTOCOL_META.flatMap((proto) => {
				const profiles = subInfo[proto.id]?.profiles ?? [];
				return profiles.map((profile) => ({
					id: `${proto.id}-${profile.host_tag}-${profile.filename}`,
					format: proto.id,
					host: profile.host_tag,
					label:
						profiles.length > 1
							? `${t(proto.labelKey, proto.fallback)} · ${profile.remark || profile.host_tag}`
							: t(proto.labelKey, proto.fallback),
				}));
			})
		: [];

	if (loadingInfo && !subInfo) {
		return (
			<div className="flex items-center justify-center gap-2 px-3 py-3 text-xs text-panel-text-muted">
				<LoaderCircle aria-hidden="true" className="size-3.5 animate-spin" />
				<span>{t("loading")}</span>
			</div>
		);
	}

	if (visibleTextFormats.length === 0 && vpnEntries.length === 0) {
		return (
			<div className="px-3 py-2.5 text-xs text-panel-text-muted">
				{t("userDialog.links.noConfigs")}
			</div>
		);
	}

	const showOpenVpnHub = vpnEntries.length > 1;

	return (
		<>
			{visibleTextFormats.map((item) => (
				<div
					key={item.id}
					className="flex min-h-8 items-center gap-1 rounded-[9px] px-1 transition-colors min-[769px]:hover:bg-panel-elevated/70 max-md:min-h-11"
				>
					<DropdownMenuItem
						disabled={busyKey !== null}
						onSelect={(event) => {
							event.preventDefault();
							copyFormat(item.id);
						}}
						className="min-h-8 flex-1 cursor-pointer gap-2 rounded-[8px] px-2 py-1 text-xs font-medium max-md:min-h-10 [&>svg]:size-3.5 [&>svg]:shrink-0"
					>
						{busyKey === `copy-${item.id}` ? (
							<LoaderCircle aria-hidden="true" className="animate-spin" />
						) : (
							<Copy aria-hidden="true" />
						)}
						<span className="truncate">{t(item.labelKey, item.fallback)}</span>
					</DropdownMenuItem>
					{item.downloadable ? (
						<button
							type="button"
							title={t("download")}
							aria-label={`${t("download")} ${t(item.labelKey, item.fallback)}`}
							disabled={busyKey !== null}
							onPointerDown={(event) => event.stopPropagation()}
							onMouseDown={(event) => event.stopPropagation()}
							onClick={(event) => {
								event.stopPropagation();
								downloadFormat(item.id);
							}}
							className="inline-flex size-7 shrink-0 cursor-pointer items-center justify-center rounded-[7px] text-panel-text-muted transition-colors min-[769px]:hover:bg-panel-surface min-[769px]:hover:text-panel-text max-md:size-10"
						>
							{busyKey === `dl-${item.id}-` ? (
								<LoaderCircle
									aria-hidden="true"
									className="size-3.5 animate-spin"
								/>
							) : (
								<Download aria-hidden="true" className="size-3.5" />
							)}
						</button>
					) : null}
				</div>
			))}
			{vpnEntries.length > 0 ? (
				<>
					<DropdownMenuSeparator className="my-1 bg-panel-border/75" />
					{vpnEntries.map((entry) => (
						<DropdownMenuItem
							key={entry.id}
							disabled={busyKey !== null}
							onSelect={(event) => {
								event.preventDefault();
								downloadFormat(entry.format, entry.host);
							}}
							className="min-h-8 cursor-pointer gap-2 rounded-[9px] px-2.5 py-1.5 text-xs font-medium max-md:min-h-11 [&>svg]:size-3.5 [&>svg]:shrink-0"
						>
							{busyKey === `dl-${entry.format}-${entry.host}` ? (
								<LoaderCircle aria-hidden="true" className="animate-spin" />
							) : (
								<Download aria-hidden="true" />
							)}
							<span className="truncate">{entry.label}</span>
						</DropdownMenuItem>
					))}
					{showOpenVpnHub ? (
						<DropdownMenuItem
							onSelect={(event) => {
								event.preventDefault();
								openVpnTab();
							}}
							className="min-h-8 cursor-pointer gap-2 rounded-[9px] px-2.5 py-1.5 text-xs font-medium text-panel-accent max-md:min-h-11 [&>svg]:size-3.5 [&>svg]:shrink-0"
						>
							<Shield aria-hidden="true" />
							<span className="truncate">{t("qrHub.openVpnTab")}</span>
						</DropdownMenuItem>
					) : null}
				</>
			) : null}
		</>
	);
};

const QuickFormatDropdown: FC<{
	user: ActionButtonsUser;
	isRTL?: boolean;
}> = ({ user, isRTL }) => {
	const { t } = useTranslation();
	const [open, setOpen] = useState(false);

	return (
		<DropdownMenu
			dir={isRTL ? "rtl" : "ltr"}
			modal={false}
			open={open}
			onOpenChange={setOpen}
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
				collisionPadding={{
					top: 12,
					right: 12,
					bottom:
						typeof window !== "undefined" && window.innerWidth <= 768 ? 96 : 12,
					left: 12,
				}}
				onCloseAutoFocus={(event) => event.preventDefault()}
				onPointerDown={(event) => event.stopPropagation()}
				onMouseDown={(event) => event.stopPropagation()}
				onClick={(event) => event.stopPropagation()}
				className="max-h-[min(360px,calc(100dvh-24px))] w-max min-w-[216px] overflow-y-auto overscroll-contain rounded-[14px] border border-panel-border bg-panel-surface p-1.5 text-panel-text shadow-[0_18px_48px_-12px_rgba(0,0,0,0.45)]"
			>
				{open ? (
					<FormatMenuItems user={user} onDone={() => setOpen(false)} />
				) : null}
			</DropdownMenuContent>
		</DropdownMenu>
	);
};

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
			onPointerDown={(event) => event.stopPropagation()}
			onMouseDown={(event) => event.stopPropagation()}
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
