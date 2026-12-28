import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { Button } from "components/ui/button";
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogHeader,
	DialogTitle,
} from "components/ui/dialog";
import { Popover, PopoverContent, PopoverTrigger } from "components/ui/popover";
import dayjs from "dayjs";
import { AnimatePresence, motion } from "framer-motion";
import { useDisclosure } from "hooks/useDisclosure";
import useGetUser from "hooks/useGetUser";
import { useMediaQuery } from "hooks/useMediaQuery";
import { cn } from "lib/cn";
import {
	ArrowLeft,
	ArrowRight,
	Bell,
	CheckCheck,
	LoaderCircle,
	MailOpen,
	X,
} from "lucide-react";
import {
	createContext,
	type FC,
	type MouseEvent as ReactMouseEvent,
	type ReactNode,
	useCallback,
	useContext,
	useEffect,
	useMemo,
	useRef,
	useState,
} from "react";
import { createPortal } from "react-dom";
import { useTranslation } from "react-i18next";
import { useLocation, useNavigate } from "react-router-dom";
import { getNotifications, markNotificationsRead } from "service/notifications";
import {
	getBrowserSubscription,
	pushSupported,
	syncPushSubscription,
} from "service/pushNotifications";
import type { NotificationItem } from "types/Notification";
import {
	PUSH_SYNC_STORAGE_KEY,
	formatNotificationSender,
	localizeSystemNotification,
	normalizePushLang,
} from "utils/notificationLocale";

type NotificationContextValue = {
	unread: number;
	items: NotificationItem[];
	isOpen: boolean;
	onOpen: () => void;
	onClose: () => void;
	markAll: () => void;
	isMarkingAll: boolean;
	openItem: (item: NotificationItem) => void;
	incomingNotification: NotificationItem | null;
	dismissIncomingNotification: () => void;
};

const NotificationContext = createContext<NotificationContextValue | null>(
	null,
);

const PUSH_PROMPT_DISMISSED_KEY = "rb-push-prompt-dismissed";
const DISMISSED_POPUPS_STORAGE_KEY = "rb-dismissed-popups";
const MAX_VISIBLE_POPUPS = 3;
const MAX_STORED_DISMISSED_IDS = 100;
const DESKTOP_POPUP_BASE_TOP = 76;
const POPOVER_GAP_PX = 12;
const VIEWPORT_BOTTOM_MARGIN_PX = 16;
const POPOVER_SETTLE_UP_MS = 110;
const OPEN_OVERLAP_SELECTOR =
	'[data-slot="popover-content"][data-state="open"], [data-slot="dropdown-menu-content"][data-state="open"], [data-profile-window="true"][data-state="open"]';

const nodeMatchesOverlap = (node: Node): boolean =>
	node instanceof Element &&
	(node.matches(OPEN_OVERLAP_SELECTOR) ||
		node.querySelector(OPEN_OVERLAP_SELECTOR) !== null);

const getPopupDurationMs = (kind: string): number => {
	if (kind === "node_offline") return 18000;
	if (
		kind === "admin_expiry" ||
		kind === "admin_traffic" ||
		kind === "admin_users_limit"
	) {
		return 12000;
	}
	return 7500;
};

const loadDismissedPopupIds = (storageKey: string | null): Set<number> => {
	if (typeof window === "undefined" || !storageKey) return new Set();
	try {
		const raw = window.localStorage.getItem(storageKey);
		if (!raw) return new Set();
		const parsed = JSON.parse(raw);
		if (!Array.isArray(parsed)) return new Set();
		return new Set(
			parsed.filter((value): value is number => typeof value === "number"),
		);
	} catch {
		return new Set();
	}
};

const saveDismissedPopupIds = (storageKey: string | null, ids: Set<number>) => {
	if (typeof window === "undefined" || !storageKey) return;
	try {
		const trimmed = Array.from(ids).slice(-MAX_STORED_DISMISSED_IDS);
		window.localStorage.setItem(storageKey, JSON.stringify(trimmed));
	} catch {
		return;
	}
};

interface NotificationPopupCardProps {
	entry: NotificationItem;
	isRTL: boolean;
	isStackPaused: boolean;
	onOpen: (item: NotificationItem) => void;
	onDismiss: (item: NotificationItem) => void;
	onAutoExpire: (id: number) => void;
}

const NotificationPopupCard: FC<NotificationPopupCardProps> = ({
	entry,
	isRTL,
	isStackPaused,
	onOpen,
	onDismiss,
	onAutoExpire,
}) => {
	const { t, i18n } = useTranslation();
	const ArrowIcon = isRTL ? ArrowLeft : ArrowRight;
	const localized = localizeSystemNotification(entry, t, i18n.language);
	const isUrgent = entry.kind === "node_offline";
	const durationMs = getPopupDurationMs(entry.kind);
	const [isCardPaused, setIsCardPaused] = useState(false);
	const paused = isStackPaused || isCardPaused;
	const remainingRef = useRef(durationMs);
	const startedAtRef = useRef<number | null>(null);
	const onAutoExpireRef = useRef(onAutoExpire);
	onAutoExpireRef.current = onAutoExpire;

	useEffect(() => {
		if (paused) {
			if (startedAtRef.current !== null) {
				const elapsed = Date.now() - startedAtRef.current;
				remainingRef.current = Math.max(0, remainingRef.current - elapsed);
				startedAtRef.current = null;
			}
			return;
		}
		if (remainingRef.current <= 0) {
			onAutoExpireRef.current(entry.id);
			return;
		}
		startedAtRef.current = Date.now();
		const timer = window.setTimeout(() => {
			remainingRef.current = 0;
			startedAtRef.current = null;
			onAutoExpireRef.current(entry.id);
		}, remainingRef.current);
		return () => {
			window.clearTimeout(timer);
		};
	}, [entry.id, paused]);

	return (
		<motion.div
			layout
			role={isUrgent ? "alert" : "status"}
			aria-live={isUrgent ? "assertive" : "polite"}
			aria-atomic="true"
			initial={{ opacity: 0, y: -10, scale: 0.97 }}
			animate={{ opacity: 1, y: 0, scale: 1 }}
			exit={{ opacity: 0, y: -8, scale: 0.96 }}
			transition={{ duration: 0.2, ease: [0.23, 1, 0.32, 1] }}
			className="pointer-events-auto"
			onFocus={() => setIsCardPaused(true)}
			onBlur={() => setIsCardPaused(false)}
		>
			<div
				dir={isRTL ? "rtl" : "ltr"}
				className="relative overflow-hidden rounded-[18px] border border-panel-border-strong! bg-panel-surface p-3.5 text-panel-text shadow-[0_20px_52px_-12px_rgba(0,0,0,0.42)]"
			>
				<div className="flex items-start gap-3">
					<div className="relative flex size-9 shrink-0 items-center justify-center rounded-[11px] border border-panel-border! bg-panel-elevated text-panel-text-secondary">
						<Bell className="size-4" strokeWidth={1.75} />
						<span className="absolute -top-0.5 -end-0.5 size-2.5 rounded-full border-2 border-panel-surface bg-panel-accent" />
					</div>
					<div className="flex min-w-0 flex-1 flex-col gap-1">
						<div className="flex items-center justify-between gap-2">
							<p className="truncate text-[13px] font-bold tracking-[-0.01em] text-panel-text">
								{localized.title}
							</p>
							<div className="flex shrink-0 items-center gap-1.5">
								<span
									dir="ltr"
									className="text-[10.5px] font-medium text-panel-text-muted tabular-nums [unicode-bidi:isolate]"
								>
									{dayjs.unix(entry.created_at).format("HH:mm")}
								</span>
								<button
									type="button"
									aria-label={`${t("close")}: ${localized.title}`}
									onClick={() => onDismiss(entry)}
									className="inline-flex size-6 shrink-0 items-center justify-center rounded-[8px] text-panel-text-muted transition-[background-color,color,transform] duration-150 active:scale-[0.94] min-[769px]:hover:bg-panel-elevated min-[769px]:hover:text-panel-text max-md:size-9"
								>
									<X className="size-3.5" aria-hidden="true" />
								</button>
							</div>
						</div>
						<p className="line-clamp-2 text-[12px] leading-relaxed text-panel-text-secondary">
							{localized.body}
						</p>
						<div className="mt-1 flex items-center justify-between gap-2 pt-0.5">
							{entry.sender_username ? (
								<span className="truncate text-[11px] font-medium text-panel-text-muted">
									{t("notifications.inbox.from", {
										sender: formatNotificationSender(entry.sender_username, t),
									})}
								</span>
							) : (
								<span />
							)}
							<button
								type="button"
								onClick={() => onOpen(entry)}
								className="inline-flex shrink-0 items-center gap-1 rounded-[9px] bg-panel-elevated px-2.5 py-1 text-[11px] font-semibold text-panel-text transition-[background-color,transform] duration-150 active:scale-[0.96] min-[769px]:hover:bg-panel-accent min-[769px]:hover:text-white max-md:min-h-9"
							>
								<span>{t("notifications.bell.viewAll")}</span>
								<ArrowIcon className="size-3" />
							</button>
						</div>
					</div>
				</div>
				<span
					aria-hidden="true"
					className={cn(
						"pointer-events-none absolute inset-x-0 bottom-0 h-[2px]",
						isUrgent ? "bg-panel-danger/75" : "bg-panel-accent/70",
					)}
					style={{
						transformOrigin: isRTL ? "right center" : "left center",
						animation: `rb-notif-countdown ${durationMs}ms linear forwards`,
						animationPlayState: paused ? "paused" : "running",
					}}
				/>
			</div>
		</motion.div>
	);
};

export const NotificationProvider: FC<{ children: ReactNode }> = ({
	children,
}) => {
	const { t, i18n } = useTranslation();
	const navigate = useNavigate();
	const location = useLocation();
	const queryClient = useQueryClient();
	const isDesktop = useMediaQuery("(min-width: 769px)");
	const { userData } = useGetUser();
	const adminScope = userData.username.trim().toLowerCase();
	const dismissedPopupsKey = adminScope
		? `${DISMISSED_POPUPS_STORAGE_KEY}:${adminScope}`
		: null;
	const pushPromptDismissedKey = adminScope
		? `${PUSH_PROMPT_DISMISSED_KEY}:${adminScope}`
		: null;
	const { isOpen, onOpen, onClose } = useDisclosure();
	const [incomingNotifications, setIncomingNotifications] = useState<
		NotificationItem[]
	>([]);
	const [showPushPrompt, setShowPushPrompt] = useState(false);
	const [isStackHovered, setIsStackHovered] = useState(false);
	const [popupOffsetY, setPopupOffsetY] = useState(0);
	const previousItemsRef = useRef<number[] | null>(null);
	const dismissedPopupIdsRef = useRef<Set<number>>(new Set());
	const initialFetchDone = useRef(false);
	const asideRef = useRef<HTMLElement | null>(null);
	const popupOffsetRef = useRef(0);
	const settleUpTimerRef = useRef<number | null>(null);

	useEffect(() => {
		dismissedPopupIdsRef.current = loadDismissedPopupIds(dismissedPopupsKey);
		setIncomingNotifications([]);
		setShowPushPrompt(false);
		previousItemsRef.current = null;
		initialFetchDone.current = false;
	}, [dismissedPopupsKey]);

	const inbox = useQuery({
		queryKey: ["notifications", "bell"],
		queryFn: () => getNotifications({ limit: 8 }),
		refetchInterval: 25000,
		refetchOnWindowFocus: true,
	});

	const markAllMutation = useMutation({
		mutationFn: () => markNotificationsRead({ all: true }),
		onSuccess: () =>
			queryClient.invalidateQueries({ queryKey: ["notifications"] }),
	});

	const markOneMutation = useMutation({
		mutationFn: (id: number) => markNotificationsRead({ ids: [id] }),
		onSuccess: () =>
			queryClient.invalidateQueries({ queryKey: ["notifications"] }),
	});

	const unread = inbox.data?.unread ?? 0;
	const items = inbox.data?.items ?? [];

	useEffect(() => {
		if (!inbox.data) return;
		const currentIds = items.map((item) => item.id);

		if (!initialFetchDone.current) {
			initialFetchDone.current = true;
			previousItemsRef.current = currentIds;
			return;
		}

		if (previousItemsRef.current) {
			const previousIds = new Set(previousItemsRef.current);
			const dismissedIds = dismissedPopupIdsRef.current;
			const newItems = items.filter(
				(item) =>
					!previousIds.has(item.id) &&
					!dismissedIds.has(item.id) &&
					item.read_at === null,
			);
			if (newItems.length > 0) {
				setIncomingNotifications((current) => {
					const byId = new Map<number, NotificationItem>();
					for (const entry of [...newItems, ...current]) {
						if (!dismissedIds.has(entry.id) && !byId.has(entry.id)) {
							byId.set(entry.id, entry);
						}
					}
					return Array.from(byId.values()).sort(
						(a, b) => b.created_at - a.created_at || b.id - a.id,
					);
				});
			} else {
				const unreadSet = new Set(
					items.filter((item) => item.read_at === null).map((item) => item.id),
				);
				setIncomingNotifications((current) =>
					current.filter(
						(entry) => unreadSet.has(entry.id) && !dismissedIds.has(entry.id),
					),
				);
			}
		}

		previousItemsRef.current = currentIds;
	}, [inbox.data, items]);

	const markAll = useCallback(() => {
		markAllMutation.mutate();
	}, [markAllMutation]);

	const rememberDismissedPopupIds = useCallback(
		(ids: number[]) => {
			if (ids.length === 0) return;
			const set = dismissedPopupIdsRef.current;
			let changed = false;
			for (const id of ids) {
				if (!set.has(id)) {
					set.add(id);
					changed = true;
				}
			}
			if (changed) {
				saveDismissedPopupIds(dismissedPopupsKey, set);
			}
		},
		[dismissedPopupsKey],
	);

	const openItem = useCallback(
		(item: NotificationItem) => {
			rememberDismissedPopupIds([item.id]);
			if (item.read_at === null) {
				markOneMutation.mutate(item.id);
			}
			setIncomingNotifications((current) =>
				current.filter((entry) => entry.id !== item.id),
			);
			onClose();
			navigate("/notifications");
		},
		[markOneMutation, navigate, onClose, rememberDismissedPopupIds],
	);

	const dismissPopupItem = useCallback(
		(item: NotificationItem) => {
			rememberDismissedPopupIds([item.id]);
			setIncomingNotifications((current) =>
				current.filter((entry) => entry.id !== item.id),
			);
			if (item.read_at === null) {
				markOneMutation.mutate(item.id);
			}
		},
		[markOneMutation, rememberDismissedPopupIds],
	);

	const autoExpirePopupItem = useCallback(
		(id: number) => {
			rememberDismissedPopupIds([id]);
			setIncomingNotifications((current) =>
				current.filter((entry) => entry.id !== id),
			);
		},
		[rememberDismissedPopupIds],
	);

	const visiblePopups = incomingNotifications.slice(0, MAX_VISIBLE_POPUPS);
	const overflowCount = Math.max(
		0,
		incomingNotifications.length - MAX_VISIBLE_POPUPS,
	);
	const incomingNotification = visiblePopups[0] ?? null;

	const dismissAllPopups = useCallback(() => {
		const allIds = incomingNotifications.map((entry) => entry.id);
		rememberDismissedPopupIds(allIds);
		const unreadIds = incomingNotifications
			.filter((entry) => entry.read_at === null)
			.map((entry) => entry.id);
		setIncomingNotifications([]);
		if (unreadIds.length > 0) {
			markNotificationsRead({ ids: unreadIds })
				.then(() =>
					queryClient.invalidateQueries({ queryKey: ["notifications"] }),
				)
				.catch(() => undefined);
		}
	}, [incomingNotifications, queryClient, rememberDismissedPopupIds]);

	useEffect(() => {
		if (visiblePopups.length === 0) return;
		const onKeyDown = (event: KeyboardEvent) => {
			if (event.key !== "Escape") return;
			if (
				document.querySelector(
					'[role="dialog"][data-state="open"], [role="alertdialog"][data-state="open"]',
				)
			) {
				return;
			}
			const newest = visiblePopups[0];
			if (newest) {
				dismissPopupItem(newest);
			}
		};
		window.addEventListener("keydown", onKeyDown);
		return () => window.removeEventListener("keydown", onKeyDown);
	}, [dismissPopupItem, visiblePopups]);

	const dismissIncomingNotification = useCallback(() => {
		if (!incomingNotification) return;
		dismissPopupItem(incomingNotification);
	}, [dismissPopupItem, incomingNotification]);

	const isRTL = i18n.dir(i18n.language) === "rtl";
	const pushLang = normalizePushLang(i18n.language);

	useEffect(() => {
		if (!pushSupported() || Notification.permission !== "granted") return;
		let cancelled = false;
		void (async () => {
			try {
				const existing = await getBrowserSubscription();
				if (cancelled || !existing) return;
				const marker = `${existing.endpoint}|${pushLang}`;
				if (window.localStorage.getItem(PUSH_SYNC_STORAGE_KEY) === marker) {
					return;
				}
				await syncPushSubscription(pushLang);
				if (!cancelled) {
					window.localStorage.setItem(PUSH_SYNC_STORAGE_KEY, marker);
				}
			} catch {
				return;
			}
		})();
		return () => {
			cancelled = true;
		};
	}, [pushLang]);

	useEffect(() => {
		if (!pushPromptDismissedKey) return;
		if (!pushSupported()) return;
		if (Notification.permission === "denied") return;
		if (window.localStorage.getItem(pushPromptDismissedKey) === "1") return;
		if (location.pathname.endsWith("/notifications")) {
			setShowPushPrompt(false);
			return;
		}
		let cancelled = false;
		const timer = window.setTimeout(() => {
			void (async () => {
				try {
					const existing = await getBrowserSubscription();
					if (!cancelled && !existing) {
						setShowPushPrompt(true);
					}
				} catch {
					return;
				}
			})();
		}, 1800);
		return () => {
			cancelled = true;
			window.clearTimeout(timer);
		};
	}, [location.pathname, pushPromptDismissedKey]);

	const dismissPushPromptForever = useCallback(() => {
		if (pushPromptDismissedKey) {
			window.localStorage.setItem(pushPromptDismissedKey, "1");
		}
		setShowPushPrompt(false);
	}, [pushPromptDismissedKey]);

	const goToEnablePush = useCallback(() => {
		setShowPushPrompt(false);
		navigate("/notifications?highlight=push");
	}, [navigate]);

	const shouldShowPushPrompt =
		showPushPrompt &&
		!location.pathname.endsWith("/notifications") &&
		visiblePopups.length < MAX_VISIBLE_POPUPS;

	const hasAnyPopupVisible = visiblePopups.length > 0 || shouldShowPushPrompt;

	useEffect(() => {
		popupOffsetRef.current = popupOffsetY;
	}, [popupOffsetY]);

	useEffect(() => {
		if (!isDesktop || !hasAnyPopupVisible) {
			if (settleUpTimerRef.current !== null) {
				window.clearTimeout(settleUpTimerRef.current);
				settleUpTimerRef.current = null;
			}
			if (popupOffsetRef.current !== 0) {
				setPopupOffsetY(0);
			}
			return;
		}

		let rafId: number | null = null;
		const observedElements = new Set<Element>();
		const resizeObserver =
			typeof ResizeObserver !== "undefined"
				? new ResizeObserver(() => scheduleMeasure())
				: null;

		const syncObserved = (elements: Element[]) => {
			if (!resizeObserver) return;
			const nextSet = new Set(elements);
			for (const el of Array.from(observedElements)) {
				if (!nextSet.has(el)) {
					resizeObserver.unobserve(el);
					observedElements.delete(el);
				}
			}
			for (const el of elements) {
				if (!observedElements.has(el)) {
					resizeObserver.observe(el);
					observedElements.add(el);
				}
			}
		};

		const measure = () => {
			rafId = null;
			const aside = asideRef.current;
			if (!aside) return;

			const asideRect = aside.getBoundingClientRect();
			const candidates = Array.from(
				document.querySelectorAll(OPEN_OVERLAP_SELECTOR),
			).filter((el) => !aside.contains(el));

			const overlapping: Element[] = [];
			let maxBottom = DESKTOP_POPUP_BASE_TOP;

			for (const el of candidates) {
				const rect = el.getBoundingClientRect();
				if (rect.width === 0 || rect.height === 0) continue;
				const overlapsX =
					rect.right > asideRect.left - 4 && rect.left < asideRect.right + 4;
				if (!overlapsX) continue;
				if (rect.bottom <= DESKTOP_POPUP_BASE_TOP - 8) continue;
				if (rect.top >= window.innerHeight - 64) continue;
				overlapping.push(el);
				maxBottom = Math.max(maxBottom, rect.bottom + POPOVER_GAP_PX);
			}

			syncObserved(overlapping);

			const rawOffset = Math.max(
				0,
				Math.round(maxBottom - DESKTOP_POPUP_BASE_TOP),
			);
			const maxAllowedOffset = Math.max(
				0,
				window.innerHeight -
					DESKTOP_POPUP_BASE_TOP -
					aside.offsetHeight -
					VIEWPORT_BOTTOM_MARGIN_PX,
			);
			const nextOffset = Math.min(rawOffset, maxAllowedOffset);
			const currentOffset = popupOffsetRef.current;

			if (nextOffset >= currentOffset) {
				if (settleUpTimerRef.current !== null) {
					window.clearTimeout(settleUpTimerRef.current);
					settleUpTimerRef.current = null;
				}
				if (nextOffset !== currentOffset) {
					setPopupOffsetY(nextOffset);
				}
			} else {
				if (settleUpTimerRef.current !== null) {
					window.clearTimeout(settleUpTimerRef.current);
				}
				settleUpTimerRef.current = window.setTimeout(() => {
					settleUpTimerRef.current = null;
					setPopupOffsetY(nextOffset);
				}, POPOVER_SETTLE_UP_MS);
			}
		};

		const scheduleMeasure = () => {
			if (rafId !== null) return;
			rafId = window.requestAnimationFrame(measure);
		};

		scheduleMeasure();

		const mutationObserver = new MutationObserver((mutations) => {
			for (const mutation of mutations) {
				if (mutation.type === "childList") {
					for (let i = 0; i < mutation.addedNodes.length; i++) {
						if (nodeMatchesOverlap(mutation.addedNodes[i])) {
							scheduleMeasure();
							return;
						}
					}
					for (let i = 0; i < mutation.removedNodes.length; i++) {
						if (nodeMatchesOverlap(mutation.removedNodes[i])) {
							scheduleMeasure();
							return;
						}
					}
					continue;
				}
				if (mutation.attributeName === "data-state") {
					scheduleMeasure();
					return;
				}
				if (
					mutation.attributeName === "style" &&
					mutation.target instanceof Element &&
					(mutation.target.hasAttribute("data-radix-popper-content-wrapper") ||
						mutation.target.matches(OPEN_OVERLAP_SELECTOR))
				) {
					scheduleMeasure();
					return;
				}
			}
		});
		mutationObserver.observe(document.body, {
			childList: true,
			subtree: true,
			attributes: true,
			attributeFilter: ["data-state", "style"],
		});
		window.addEventListener("resize", scheduleMeasure, { passive: true });

		return () => {
			mutationObserver.disconnect();
			resizeObserver?.disconnect();
			window.removeEventListener("resize", scheduleMeasure);
			if (rafId !== null) {
				window.cancelAnimationFrame(rafId);
			}
			if (settleUpTimerRef.current !== null) {
				window.clearTimeout(settleUpTimerRef.current);
				settleUpTimerRef.current = null;
			}
		};
	}, [isDesktop, hasAnyPopupVisible]);

	const contextValue = useMemo(
		() => ({
			unread,
			items,
			isOpen,
			onOpen,
			onClose,
			markAll,
			isMarkingAll: markAllMutation.isPending,
			openItem,
			incomingNotification,
			dismissIncomingNotification,
		}),
		[
			unread,
			items,
			isOpen,
			onOpen,
			onClose,
			markAll,
			markAllMutation.isPending,
			openItem,
			incomingNotification,
			dismissIncomingNotification,
		],
	);

	return (
		<NotificationContext.Provider value={contextValue}>
			{children}
			<Dialog
				open={isOpen}
				onOpenChange={(nextOpen) => {
					if (nextOpen) onOpen();
					else onClose();
				}}
			>
				<DialogContent
					dir={isRTL ? "rtl" : "ltr"}
					showCloseButton={false}
					className="flex max-h-[calc(100dvh-2rem)] w-[calc(100vw-1.5rem)] max-w-[400px] flex-col gap-0 overflow-hidden rounded-[20px] border border-panel-border! bg-panel-surface p-3 text-panel-text shadow-[0_24px_64px_-12px_rgba(0,0,0,0.48)] sm:w-full sm:max-w-[400px]"
				>
					<DialogHeader className="sr-only">
						<DialogTitle>{t("notifications.bell.label")}</DialogTitle>
						<DialogDescription>
							{t("notifications.description")}
						</DialogDescription>
					</DialogHeader>
					<NotificationListPanel
						items={items}
						unread={unread}
						isMarkingAll={markAllMutation.isPending}
						isRTL={isRTL}
						onMarkAll={markAll}
						onClosePanel={onClose}
						onSelectItem={(item) => {
							openItem(item);
						}}
						onViewAll={() => {
							onClose();
							navigate("/notifications");
						}}
					/>
				</DialogContent>
			</Dialog>
			{typeof document !== "undefined"
				? createPortal(
						<aside
							ref={asideRef}
							aria-label={t("notifications.menu")}
							onMouseEnter={() => setIsStackHovered(true)}
							onMouseLeave={() => setIsStackHovered(false)}
							style={
								isDesktop
									? {
											transform: `translate3d(0, ${popupOffsetY}px, 0)`,
											transition:
												"transform 280ms cubic-bezier(0.22, 1, 0.36, 1)",
										}
									: undefined
							}
							className="pointer-events-none fixed bottom-[calc(env(safe-area-inset-bottom,0px)+84px)] end-4 z-[9990] flex w-full max-w-[min(368px,calc(100vw-28px))] flex-col gap-2.5 min-[769px]:bottom-auto min-[769px]:top-[76px]"
						>
							<AnimatePresence initial={false}>
								{visiblePopups.map((entry) => (
									<NotificationPopupCard
										key={`notif-${entry.id}`}
										entry={entry}
										isRTL={isRTL}
										isStackPaused={isStackHovered}
										onOpen={openItem}
										onDismiss={dismissPopupItem}
										onAutoExpire={autoExpirePopupItem}
									/>
								))}
								{visiblePopups.length > 0 ? (
									<motion.div
										key="popup-stack-controls"
										layout
										initial={{ opacity: 0, y: -6 }}
										animate={{ opacity: 1, y: 0 }}
										exit={{ opacity: 0, y: -6 }}
										transition={{ duration: 0.16, ease: [0.23, 1, 0.32, 1] }}
										className="pointer-events-auto flex items-center justify-between gap-2 rounded-[12px] border border-panel-border/80! bg-panel-surface px-3 py-1.5 shadow-sm"
										dir={isRTL ? "rtl" : "ltr"}
									>
										<button
											type="button"
											onClick={() => {
												onClose();
												navigate("/notifications");
											}}
											className="inline-flex items-center gap-1 text-[11px] font-semibold text-panel-accent min-[769px]:hover:underline max-md:min-h-9"
										>
											<span>
												{overflowCount > 0
													? `+${overflowCount} ${t("notifications.bell.viewAll")}`
													: t("notifications.bell.viewAll")}
											</span>
										</button>
										{visiblePopups.length >= 2 || overflowCount > 0 ? (
											<button
												type="button"
												onClick={dismissAllPopups}
												className="inline-flex items-center gap-1 text-[11px] font-semibold text-panel-text-muted transition-colors min-[769px]:hover:text-panel-text max-md:min-h-9"
											>
												<CheckCheck className="size-3.5" aria-hidden="true" />
												<span>{t("notifications.inbox.markAllRead")}</span>
											</button>
										) : null}
									</motion.div>
								) : null}
								{shouldShowPushPrompt ? (
									<motion.div
										key="push-prompt"
										layout
										initial={{ opacity: 0, y: -10, scale: 0.97 }}
										animate={{ opacity: 1, y: 0, scale: 1 }}
										exit={{ opacity: 0, y: -8, scale: 0.96 }}
										transition={{ duration: 0.2, ease: [0.23, 1, 0.32, 1] }}
										className="pointer-events-auto"
									>
										<div
											dir={isRTL ? "rtl" : "ltr"}
											className="rounded-[18px] border border-panel-border-strong! bg-panel-surface p-4 text-panel-text shadow-[0_20px_52px_-12px_rgba(0,0,0,0.42)]"
										>
											<div className="flex items-start gap-3">
												<div className="flex size-9 shrink-0 items-center justify-center rounded-[11px] bg-panel-accent/14 text-panel-accent">
													<Bell className="size-4" strokeWidth={1.75} />
												</div>
												<div className="min-w-0 flex-1">
													<p className="text-[13.5px] font-bold tracking-[-0.01em] text-panel-text">
														{t("notifications.pushPrompt.title")}
													</p>
													<p className="mt-1 text-[12px] leading-relaxed text-panel-text-secondary">
														{t("notifications.pushPrompt.description")}
													</p>
													<div className="mt-3 flex flex-wrap items-center gap-2">
														<Button
															type="button"
															size="sm"
															onClick={goToEnablePush}
															className="h-8 rounded-[10px] px-3 text-xs font-semibold max-md:min-h-11"
														>
															{t("notifications.pushPrompt.enable")}
														</Button>
														<Button
															type="button"
															variant="ghost"
															size="sm"
															onClick={dismissPushPromptForever}
															className="h-8 rounded-[10px] px-2.5 text-xs font-medium text-panel-text-muted min-[769px]:hover:text-panel-text max-md:min-h-11"
														>
															{t("notifications.pushPrompt.dismiss")}
														</Button>
													</div>
												</div>
											</div>
										</div>
									</motion.div>
								) : null}
							</AnimatePresence>
						</aside>,
						document.body,
					)
				: null}
		</NotificationContext.Provider>
	);
};

export const useNotificationCenter = () => {
	const context = useContext(NotificationContext);
	if (!context) {
		throw new Error(
			"useNotificationCenter must be used within NotificationProvider",
		);
	}
	return context;
};

export const useUnreadNotifications = () =>
	useContext(NotificationContext)?.unread ?? 0;

interface NotificationListPanelProps {
	items: NotificationItem[];
	unread: number;
	isMarkingAll: boolean;
	isRTL: boolean;
	onMarkAll: () => void;
	onSelectItem: (item: NotificationItem) => void;
	onViewAll: () => void;
	onClosePanel?: () => void;
}

const NotificationListPanel: FC<NotificationListPanelProps> = ({
	items,
	unread,
	isMarkingAll,
	isRTL,
	onMarkAll,
	onSelectItem,
	onViewAll,
	onClosePanel,
}) => {
	const { t, i18n } = useTranslation();
	const ArrowIcon = isRTL ? ArrowLeft : ArrowRight;

	return (
		<div
			dir={isRTL ? "rtl" : "ltr"}
			className="flex flex-col select-none text-panel-text"
		>
			<div className="flex items-center justify-between gap-2 border-b border-panel-border/80! px-2 pb-2.5 pt-0.5">
				<div className="flex min-w-0 items-center gap-2">
					<span className="flex size-7 shrink-0 items-center justify-center rounded-[9px] bg-panel-elevated text-panel-text-secondary">
						<Bell className="size-3.5" strokeWidth={1.75} />
					</span>
					<span className="truncate text-[13px] font-bold tracking-[-0.01em] text-panel-text">
						{t("notifications.bell.label")}
					</span>
					{unread > 0 ? (
						<span
							dir="ltr"
							className="inline-flex h-[18px] min-w-[18px] shrink-0 items-center justify-center rounded-full bg-panel-accent px-1.5 text-[10px] font-bold text-white tabular-nums [unicode-bidi:isolate]"
						>
							{unread > 99 ? "99+" : unread}
						</span>
					) : null}
				</div>
				<div className="flex shrink-0 items-center gap-1">
					{unread > 0 ? (
						<button
							type="button"
							disabled={isMarkingAll}
							onClick={(e: ReactMouseEvent) => {
								e.stopPropagation();
								onMarkAll();
							}}
							className="inline-flex h-7 items-center gap-1 rounded-[9px] px-2 text-[11px] font-semibold text-panel-text-secondary transition-[background-color,color,transform] duration-150 active:scale-[0.96] disabled:opacity-50 min-[769px]:hover:bg-panel-elevated min-[769px]:hover:text-panel-text"
						>
							{isMarkingAll ? (
								<LoaderCircle className="size-3.5 animate-spin text-panel-accent" />
							) : (
								<CheckCheck className="size-3.5 text-panel-accent" />
							)}
							<span>{t("notifications.inbox.markAllRead")}</span>
						</button>
					) : null}
					{onClosePanel ? (
						<button
							type="button"
							aria-label={t("close")}
							onClick={onClosePanel}
							className="inline-flex size-7 shrink-0 items-center justify-center rounded-[9px] text-panel-text-muted transition-[background-color,color,transform] duration-150 active:scale-[0.95] min-[769px]:hover:bg-panel-elevated min-[769px]:hover:text-panel-text"
						>
							<X className="size-3.5" />
						</button>
					) : null}
				</div>
			</div>

			<div className="max-h-[min(280px,46dvh)] overflow-y-auto overscroll-contain px-1 py-2">
				{items.length === 0 ? (
					<div className="flex flex-col items-center justify-center px-4 py-8 text-center">
						<div className="mb-2.5 flex size-10 items-center justify-center rounded-[12px] border border-panel-border! bg-panel-elevated text-panel-text-muted">
							<MailOpen className="size-[18px]" strokeWidth={1.75} />
						</div>
						<p className="text-[13px] font-semibold text-panel-text">
							{t("notifications.bell.empty")}
						</p>
					</div>
				) : (
					<div className="flex flex-col gap-1.5">
						{items.slice(0, 6).map((item) => {
							const isUnread = item.read_at === null;
							return (
								<button
									key={item.id}
									type="button"
									onClick={(e: ReactMouseEvent) => {
										e.stopPropagation();
										onSelectItem(item);
									}}
									className={cn(
										"flex w-full flex-col gap-1.5 rounded-[14px] border p-2.5 text-start transition-[background-color,border-color,transform] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] active:scale-[0.99] min-[769px]:hover:border-panel-border-strong! min-[769px]:hover:bg-panel-elevated",
										isUnread
											? "border-panel-border-strong! bg-panel-elevated/80"
											: "border-panel-border/75! bg-panel-surface/80 opacity-85",
									)}
								>
									<div className="flex items-center justify-between gap-2">
										<div className="flex min-w-0 items-center gap-2">
											{isUnread ? (
												<span className="size-2 shrink-0 rounded-full bg-panel-accent" />
											) : null}
											<span
												className={cn(
													"truncate text-[12.5px] text-panel-text",
													isUnread ? "font-bold" : "font-semibold",
												)}
											>
												{
													localizeSystemNotification(item, t, i18n.language)
														.title
												}
											</span>
										</div>
										<span
											dir="ltr"
											className="shrink-0 text-[10.5px] font-medium text-panel-text-muted tabular-nums [unicode-bidi:isolate]"
										>
											{dayjs.unix(item.created_at).format("HH:mm · MM/DD")}
										</span>
									</div>
									<p className="line-clamp-2 text-[11.5px] leading-relaxed text-panel-text-secondary">
										{localizeSystemNotification(item, t, i18n.language).body}
									</p>
									{item.sender_username ? (
										<span className="text-[10.5px] font-medium text-panel-text-muted">
											{t("notifications.inbox.from", {
												sender: formatNotificationSender(
													item.sender_username,
													t,
												),
											})}
										</span>
									) : null}
								</button>
							);
						})}
					</div>
				)}
			</div>

			<div className="border-t border-panel-border/80! px-1 pt-2 pb-0.5">
				<Button
					type="button"
					variant="outline"
					size="sm"
					onClick={(e: ReactMouseEvent) => {
						e.stopPropagation();
						onViewAll();
					}}
					className="h-9 w-full justify-center gap-1.5 rounded-[12px] border-panel-border! bg-panel-elevated/60 text-xs font-semibold text-panel-text shadow-none transition-[background-color,border-color,transform] duration-150 active:scale-[0.98] min-[769px]:hover:border-panel-border-strong! min-[769px]:hover:bg-panel-elevated"
				>
					<span>{t("notifications.bell.viewAll")}</span>
					<ArrowIcon className="size-3.5" />
				</Button>
			</div>
		</div>
	);
};

export interface NotificationMenuItemProps {
	onNavigate?: () => void;
	isOpen?: boolean;
	isPressing?: boolean;
	onToggle?: () => void;
	onClose?: () => void;
}

export const NotificationMenuItem: FC<NotificationMenuItemProps> = ({
	onNavigate,
	isOpen: controlledIsOpen,
	isPressing = false,
	onToggle: controlledOnToggle,
	onClose: controlledOnClose,
}) => {
	const { t, i18n } = useTranslation();
	const navigate = useNavigate();
	const localDisclosure = useDisclosure();
	const isDesktop = useMediaQuery("(min-width: 769px)");
	const isControlled = controlledIsOpen !== undefined;
	const isOpen = isControlled ? controlledIsOpen : localDisclosure.isOpen;
	const { unread, items, openItem, markAll, isMarkingAll } =
		useNotificationCenter();
	const isRTL = i18n.dir(i18n.language) === "rtl";

	const handleOpenChange = (nextOpen: boolean) => {
		if (isControlled) {
			if (nextOpen) controlledOnToggle?.();
			else controlledOnClose?.();
			return;
		}
		if (nextOpen) localDisclosure.onOpen();
		else localDisclosure.onClose();
	};

	const triggerButton = (
		<button
			type="button"
			data-submenu-trigger="true"
			onClick={(e: ReactMouseEvent) => {
				e.stopPropagation();
				if (controlledOnToggle) controlledOnToggle();
				else handleOpenChange(!isOpen);
			}}
			className={cn(
				"flex h-[38px] w-full items-center justify-between gap-2.5 rounded-[12px] px-3 text-[13px] font-medium text-panel-text transition-[background-color,transform] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] outline-none select-none active:scale-[0.97] active:bg-panel-elevated focus-visible:bg-panel-elevated min-[769px]:hover:bg-panel-elevated",
				isPressing || isOpen ? "bg-panel-elevated" : "bg-transparent",
				isPressing && "scale-[0.97]",
			)}
		>
			<span className="flex min-w-0 items-center gap-2.5">
				<Bell className="size-4 shrink-0 text-panel-text" strokeWidth={1.75} />
				<span className="truncate">{t("notifications.menu")}</span>
			</span>
			{unread > 0 ? (
				<span
					dir="ltr"
					className="inline-flex h-[18px] min-w-[18px] items-center justify-center rounded-full bg-panel-accent px-1.5 text-[10px] font-bold text-white tabular-nums [unicode-bidi:isolate]"
				>
					{unread > 99 ? "99+" : unread}
				</span>
			) : null}
		</button>
	);

	return (
		<Popover open={isOpen} onOpenChange={handleOpenChange}>
			<PopoverTrigger asChild>{triggerButton}</PopoverTrigger>
			<PopoverContent
				dir={isRTL ? "rtl" : "ltr"}
				data-profile-window="true"
				data-profile-submenu="true"
				data-notification-menu-list="true"
				side={isDesktop ? (isRTL ? "left" : "right") : "bottom"}
				align={isDesktop ? "start" : "center"}
				sideOffset={8}
				collisionPadding={12}
				className="z-[10005] w-[min(340px,calc(100vw-24px))] max-w-[380px] max-h-[min(calc(var(--radix-popover-content-available-height,72dvh)-8px),calc(100dvh-24px))] overflow-y-auto overscroll-contain rounded-[20px] border border-panel-border! bg-panel-surface p-2.5 text-panel-text shadow-[0_20px_52px_-12px_rgba(0,0,0,0.42)]"
			>
				<NotificationListPanel
					items={items}
					unread={unread}
					isMarkingAll={isMarkingAll}
					isRTL={isRTL}
					onMarkAll={markAll}
					onSelectItem={(item) => {
						handleOpenChange(false);
						onNavigate?.();
						openItem(item);
					}}
					onViewAll={() => {
						handleOpenChange(false);
						onNavigate?.();
						navigate("/notifications");
					}}
				/>
			</PopoverContent>
		</Popover>
	);
};

export const NotificationBell: FC = () => {
	const { t, i18n } = useTranslation();
	const navigate = useNavigate();
	const context = useContext(NotificationContext);
	const queryClient = useQueryClient();
	const [bellOpen, setBellOpen] = useState(false);
	const localInbox = useQuery({
		queryKey: ["notifications", "bell"],
		queryFn: () => getNotifications({ limit: 6 }),
		refetchInterval: 30000,
		enabled: !context,
	});
	const localMarkAll = useMutation({
		mutationFn: () => markNotificationsRead({ all: true }),
		onSuccess: () =>
			queryClient.invalidateQueries({ queryKey: ["notifications"] }),
	});
	const localMarkOne = useMutation({
		mutationFn: (id: number) => markNotificationsRead({ ids: [id] }),
		onSuccess: () =>
			queryClient.invalidateQueries({ queryKey: ["notifications"] }),
	});

	const unread = context ? context.unread : (localInbox.data?.unread ?? 0);
	const items = context ? context.items : (localInbox.data?.items ?? []);
	const isMarkingAll = context ? context.isMarkingAll : localMarkAll.isPending;
	const isRTL = i18n.dir(i18n.language) === "rtl";

	return (
		<Popover open={bellOpen} onOpenChange={setBellOpen}>
			<PopoverTrigger asChild>
				<Button
					type="button"
					variant="outline"
					size="sm"
					data-header-notifications="true"
					aria-label={t("notifications.bell.label")}
					className="relative size-[34px] min-w-[34px]! rounded-[12px] border-panel-border! bg-panel-surface p-0 text-panel-text shadow-[0_1px_2px_rgba(0,0,0,0.04)] transition-[background-color,border-color,color,box-shadow,transform] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] hover:bg-panel-surface dark:hover:bg-input/30 active:scale-[0.96] min-[769px]:hover:border-panel-border-strong! min-[769px]:hover:bg-panel-elevated min-[769px]:dark:hover:bg-panel-elevated min-[769px]:hover:shadow-[0_4px_12px_rgba(0,0,0,0.08)]"
				>
					<Bell className="size-4" strokeWidth={1.75} />
					{unread > 0 ? (
						<span className="absolute -top-0.5 -end-0.5 size-2.5 rounded-full border-2 border-panel-surface bg-panel-accent" />
					) : null}
				</Button>
			</PopoverTrigger>
			<PopoverContent
				dir={isRTL ? "rtl" : "ltr"}
				align={isRTL ? "start" : "end"}
				sideOffset={8}
				collisionPadding={12}
				className="z-[9999] w-[min(368px,calc(100vw-24px))] max-w-[380px] max-h-[min(calc(var(--radix-popover-content-available-height,76dvh)-8px),calc(100dvh-24px))] overflow-y-auto overscroll-contain rounded-[20px] border border-panel-border! bg-panel-surface p-2.5 text-panel-text shadow-[0_20px_52px_-12px_rgba(0,0,0,0.42)]"
			>
				<NotificationListPanel
					items={items}
					unread={unread}
					isMarkingAll={isMarkingAll}
					isRTL={isRTL}
					onMarkAll={() => {
						if (context) context.markAll();
						else localMarkAll.mutate();
					}}
					onSelectItem={(item) => {
						setBellOpen(false);
						if (context) {
							context.openItem(item);
							return;
						}
						if (item.read_at === null) {
							localMarkOne.mutate(item.id);
						}
						navigate("/notifications");
					}}
					onViewAll={() => {
						setBellOpen(false);
						navigate("/notifications");
					}}
				/>
			</PopoverContent>
		</Popover>
	);
};
