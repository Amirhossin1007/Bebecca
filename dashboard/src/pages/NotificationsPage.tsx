import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { BrowserNotificationsCard } from "components/BrowserNotificationsCard";
import { ConfirmDialog } from "components/dialogs/ConfirmDialog";
import { PageHeader, PageLoadingSkeleton, TabSystem } from "components/ui";
import { BulkActionBar } from "components/ui/BulkActionBar";
import { Badge } from "components/ui/badge";
import { Button } from "components/ui/button";
import { Checkbox } from "components/ui/checkbox";
import { Field, FieldLabel } from "components/ui/field";
import { Input } from "components/ui/input";
import { RadioGroup, RadioGroupItem } from "components/ui/radio-group";
import { toast } from "components/ui/sonner";
import { Switch } from "components/ui/switch";
import { Textarea } from "components/ui/textarea";
import useGetUser from "hooks/useGetUser";
import { cn } from "lib/cn";
import {
	Bell,
	Check,
	CheckCheck,
	MailOpen,
	RotateCcw,
	Search,
	Send,
	Trash2,
} from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import { getAPIErrorMessage } from "service/http";
import {
	deleteNotifications,
	deleteSentNotification,
	getNotificationRecipients,
	getNotificationRules,
	getNotifications,
	getSentNotifications,
	markNotificationsRead,
	sendNotification,
	updateNotificationRule,
} from "service/notifications";
import { AdminRole } from "types/Admin";
import type { NotificationRule } from "types/Notification";
import {
	localizeSystemNotification,
	formatNotificationSender,
} from "utils/notificationLocale";

const INBOX_PAGE_SIZE = 50;

const formatTime = (unix: number, isFa: boolean) => {
	const date = new Date(unix * 1000);
	const formatter = new Intl.DateTimeFormat(
		isFa ? "fa-IR-u-ca-persian" : "en-US",
		{
			year: "numeric",
			month: "2-digit",
			day: "2-digit",
			hour: "2-digit",
			minute: "2-digit",
			hour12: false,
			numberingSystem: "latn",
		},
	);
	return formatter.format(date).replace(",", "");
};

const InboxPanel = () => {
	const { t, i18n } = useTranslation();
	const isFa = i18n.language.toLowerCase().startsWith("fa");
	const queryClient = useQueryClient();
	const [filter, setFilter] = useState<"all" | "unread">("all");
	const [offset, setOffset] = useState(0);
	const [selected, setSelected] = useState<number[]>([]);
	const [pendingDelete, setPendingDelete] = useState<number[] | "all" | null>(
		null,
	);

	const inbox = useQuery({
		queryKey: ["notifications", "inbox", filter, offset],
		queryFn: () =>
			getNotifications({
				limit: INBOX_PAGE_SIZE,
				offset,
				unread_only: filter === "unread" ? true : undefined,
			}),
	});

	const refresh = () => {
		setSelected([]);
		return queryClient.invalidateQueries({ queryKey: ["notifications"] });
	};

	const onMarkError = (error: unknown) =>
		toast.error(
			getAPIErrorMessage(error) ?? t("notifications.inbox.markFailed"),
		);

	const markAll = useMutation({
		mutationFn: () => markNotificationsRead({ all: true }),
		onSuccess: refresh,
		onError: onMarkError,
	});
	const markOne = useMutation({
		mutationFn: (id: number) => markNotificationsRead({ ids: [id] }),
		onSuccess: () =>
			queryClient.invalidateQueries({ queryKey: ["notifications"] }),
		onError: onMarkError,
	});
	const markSelected = useMutation({
		mutationFn: (ids: number[]) => markNotificationsRead({ ids }),
		onSuccess: refresh,
		onError: onMarkError,
	});
	const remove = useMutation({
		mutationFn: (target: number[] | "all") =>
			deleteNotifications(target === "all" ? { all: true } : { ids: target }),
		onSuccess: (_data, target) => {
			setPendingDelete(null);
			if (target === "all") {
				setOffset(0);
			} else if (target.length >= items.length && offset > 0) {
				setOffset((prev) => Math.max(0, prev - INBOX_PAGE_SIZE));
			}
			return refresh();
		},
		onError: (error) =>
			toast.error(
				getAPIErrorMessage(error) ?? t("notifications.inbox.deleteFailed"),
			),
	});

	const items = inbox.data?.items ?? [];
	const total = inbox.data?.total ?? 0;
	const unread = inbox.data?.unread ?? 0;
	const hasPrev = offset > 0;
	const hasNext = offset + INBOX_PAGE_SIZE < total;

	const toggle = (id: number) =>
		setSelected((current) =>
			current.includes(id)
				? current.filter((item) => item !== id)
				: [...current, id],
		);

	return (
		<div className="flex flex-col gap-4">
			<BrowserNotificationsCard />

			<div className="flex flex-wrap items-center justify-between gap-2.5 rounded-[16px] border border-panel-border/80! bg-panel-surface px-4 py-2.5">
				<div className="flex flex-wrap items-center gap-3">
					<Checkbox
						disabled={items.length === 0}
						checked={
							items.length > 0 && selected.length === items.length
								? true
								: selected.length > 0
									? "indeterminate"
									: false
						}
						onCheckedChange={(checked) =>
							setSelected(checked === true ? items.map((item) => item.id) : [])
						}
						aria-label={t("selectAll")}
					/>
					<div className="flex items-center rounded-[12px] border border-panel-border/80! bg-panel-elevated/55 p-0.5">
						<button
							type="button"
							onClick={() => {
								setFilter("all");
								setOffset(0);
								setSelected([]);
							}}
							className={cn(
								"rounded-[10px] px-3 py-1 text-xs font-semibold transition-colors max-md:min-h-11",
								filter === "all"
									? "bg-panel-surface text-panel-text shadow-xs"
									: "text-panel-text-muted min-[769px]:hover:text-panel-text",
							)}
						>
							{t("notifications.inbox.filterAll")}
						</button>
						<button
							type="button"
							onClick={() => {
								setFilter("unread");
								setOffset(0);
								setSelected([]);
							}}
							className={cn(
								"rounded-[10px] px-3 py-1 text-xs font-semibold transition-colors max-md:min-h-11",
								filter === "unread"
									? "bg-panel-surface text-panel-text shadow-xs"
									: "text-panel-text-muted min-[769px]:hover:text-panel-text",
							)}
						>
							{t("notifications.inbox.filterUnread")}
						</button>
					</div>
					<p className="text-[12.5px] font-medium text-panel-text-secondary rb-tabular tabular-nums">
						{t("notifications.inbox.summary", { unread, total })}
					</p>
				</div>

				<div className="flex flex-wrap items-center gap-2">
					<Button
						disabled={!unread}
						onClick={() => markAll.mutate()}
						variant="outline"
						size="sm"
						loading={markAll.isPending}
						className="h-8 rounded-[12px] border-panel-border/80! text-xs font-semibold max-md:min-h-11"
					>
						<CheckCheck className="size-3.5 text-panel-accent" />
						<span>{t("notifications.inbox.markAllRead")}</span>
					</Button>
					<Button
						disabled={!total}
						onClick={() => setPendingDelete("all")}
						variant="outline"
						size="sm"
						className="h-8 rounded-[12px] border-panel-border/80! text-xs font-semibold text-panel-danger min-[769px]:hover:bg-panel-danger/10 max-md:min-h-11"
					>
						<Trash2 className="size-3.5" />
						<span>{t("notifications.inbox.deleteAll")}</span>
					</Button>
				</div>
			</div>

			{items.length === 0 ? (
				<div className="flex flex-col items-center justify-center gap-2.5 rounded-[20px] border border-panel-border/80! bg-panel-surface px-6 py-12 text-center">
					<span className="flex size-11 items-center justify-center rounded-[14px] bg-panel-elevated text-panel-text-muted">
						<MailOpen className="size-5" strokeWidth={1.75} />
					</span>
					<p className="text-[13px] font-medium text-panel-text-muted">
						{t("notifications.inbox.empty")}
					</p>
				</div>
			) : (
				<div className="flex flex-col gap-2.5">
					{items.map((item) => {
						const isUnread = item.read_at === null;
						const localized = localizeSystemNotification(
							item,
							t,
							i18n.language,
						);
						const displayTitle = localized.title;
						const displayBody = localized.body;
						return (
							<article
								key={item.id}
								className={cn(
									"rounded-[16px] border p-4 transition-colors",
									isUnread
										? "border-panel-border-strong! bg-panel-elevated/55"
										: "border-panel-border/80! bg-panel-surface",
								)}
							>
								<div className="mb-1.5 flex items-start justify-between gap-3">
									<div className="flex min-w-0 flex-wrap items-center gap-2">
										<Checkbox
											checked={selected.includes(item.id)}
											onCheckedChange={() => toggle(item.id)}
											aria-label={displayTitle}
										/>
										{isUnread ? (
											<span className="size-2 shrink-0 rounded-full bg-panel-accent" />
										) : null}
										<h3 className="text-[14px] font-semibold tracking-[-0.01em] text-panel-text">
											{displayTitle}
										</h3>
										{isUnread ? (
											<Badge className="rounded-full bg-panel-accent/14 px-2 py-0.5 text-[11px] font-semibold text-panel-accent">
												{t("notifications.inbox.unread")}
											</Badge>
										) : null}
									</div>
									<time
										dir="ltr"
										className="shrink-0 whitespace-nowrap text-[11px] font-medium text-panel-text-muted rb-tabular tabular-nums [unicode-bidi:isolate]"
									>
										{formatTime(item.created_at, isFa)}
									</time>
								</div>
								<p className="whitespace-pre-wrap text-[13px] leading-relaxed text-panel-text-secondary">
									{displayBody}
								</p>
								<div className="mt-3 flex flex-wrap items-center justify-between gap-2 border-t border-panel-border/50! pt-2.5">
									<p className="text-[11.5px] font-medium text-panel-text-muted">
										{t("notifications.inbox.from", {
											sender: formatNotificationSender(item.sender_username, t),
										})}
									</p>
									<div className="flex items-center gap-1">
										{isUnread ? (
											<Button
												onClick={() => markOne.mutate(item.id)}
												variant="ghost"
												size="xs"
												loading={markOne.isPending}
												className="h-8 rounded-[10px] px-2.5 text-[11.5px] font-semibold max-md:min-h-11"
											>
												<Check className="size-3.5 text-panel-accent" />
												<span>{t("notifications.inbox.markRead")}</span>
											</Button>
										) : null}
										<Button
											onClick={() => setPendingDelete([item.id])}
											variant="ghost"
											size="xs"
											aria-label={t("delete")}
											className="h-8 rounded-[10px] px-2 text-panel-danger min-[769px]:hover:bg-panel-danger/10 max-md:min-h-11 max-md:min-w-11"
										>
											<Trash2 className="size-3.5" />
										</Button>
									</div>
								</div>
							</article>
						);
					})}
				</div>
			)}

			{hasPrev || hasNext ? (
				<div className="flex items-center justify-between gap-2 rounded-[16px] border border-panel-border/80! bg-panel-surface px-4 py-2.5">
					<Button
						variant="outline"
						size="sm"
						disabled={!hasPrev}
						onClick={() => {
							setOffset((prev) => Math.max(0, prev - INBOX_PAGE_SIZE));
							setSelected([]);
						}}
						className="h-8 rounded-[12px] border-panel-border/80! text-xs font-semibold max-md:min-h-11"
					>
						{t("notifications.pagination.prev")}
					</Button>
					<span
						dir="ltr"
						className="text-xs font-medium text-panel-text-muted rb-tabular tabular-nums [unicode-bidi:isolate]"
					>
						{offset + 1}-{Math.min(offset + items.length, total)} / {total}
					</span>
					<Button
						variant="outline"
						size="sm"
						disabled={!hasNext}
						onClick={() => {
							setOffset((prev) => prev + INBOX_PAGE_SIZE);
							setSelected([]);
						}}
						className="h-8 rounded-[12px] border-panel-border/80! text-xs font-semibold max-md:min-h-11"
					>
						{t("notifications.pagination.next")}
					</Button>
				</div>
			) : null}

			<BulkActionBar
				selectedCount={selected.length}
				onClear={() => setSelected([])}
			>
				<Button
					disabled={
						!items.some(
							(item) => item.read_at === null && selected.includes(item.id),
						)
					}
					onClick={() => markSelected.mutate(selected)}
					loading={markSelected.isPending}
					size="sm"
					variant="outline"
				>
					<CheckCheck className="size-4" />
					{t("notifications.inbox.markRead")}
				</Button>
				<Button
					onClick={() => setPendingDelete(selected)}
					size="sm"
					variant="destructive"
				>
					<Trash2 className="size-4" />
					{t("delete")}
				</Button>
			</BulkActionBar>

			<ConfirmDialog
				open={pendingDelete !== null}
				onClose={() => setPendingDelete(null)}
				onConfirm={() => {
					if (pendingDelete) remove.mutate(pendingDelete);
				}}
				title={t("notifications.inbox.deleteTitle")}
				description={t(
					pendingDelete === "all"
						? "notifications.inbox.deleteAllConfirm"
						: "notifications.inbox.deleteConfirm",
					{
						count: Array.isArray(pendingDelete) ? pendingDelete.length : 0,
					},
				)}
				confirmLabel={t("delete")}
				colorScheme="red"
				loading={remove.isPending}
			/>
		</div>
	);
};

const SendPanel = () => {
	const { t, i18n } = useTranslation();
	const isFa = i18n.language.toLowerCase().startsWith("fa");
	const queryClient = useQueryClient();
	const [title, setTitle] = useState("");
	const [body, setBody] = useState("");
	const [audience, setAudience] = useState<"all" | "selected">("all");
	const [selected, setSelected] = useState<number[]>([]);
	const [adminSearch, setAdminSearch] = useState("");
	const [pendingDeleteSentId, setPendingDeleteSentId] = useState<number | null>(
		null,
	);

	const recipients = useQuery({
		queryKey: ["notifications", "recipients"],
		queryFn: () => getNotificationRecipients(),
	});
	const sent = useQuery({
		queryKey: ["notifications", "sent"],
		queryFn: () => getSentNotifications(),
	});

	const sendMutation = useMutation({
		mutationFn: sendNotification,
		onSuccess: (result) => {
			toast.success(t("notifications.send.sent", { count: result.recipients }));
			setTitle("");
			setBody("");
			setSelected([]);
			setAdminSearch("");
			queryClient.invalidateQueries({ queryKey: ["notifications"] });
		},
		onError: (error) => {
			toast.error(getAPIErrorMessage(error) ?? t("notifications.send.failed"));
		},
	});

	const deleteSentMutation = useMutation({
		mutationFn: deleteSentNotification,
		onSuccess: () => {
			setPendingDeleteSentId(null);
			queryClient.invalidateQueries({ queryKey: ["notifications"] });
		},
		onError: (error) => {
			toast.error(
				getAPIErrorMessage(error) ?? t("notifications.send.deleteFailed"),
			);
		},
	});

	const filteredRecipients = useMemo(() => {
		const list = recipients.data?.items ?? [];
		const q = adminSearch.trim().toLowerCase();
		if (!q) return list;
		return list.filter(
			(admin) =>
				admin.username.toLowerCase().includes(q) ||
				admin.role.toLowerCase().includes(q),
		);
	}, [recipients.data?.items, adminSearch]);

	const toggle = (id: number) =>
		setSelected((current) =>
			current.includes(id)
				? current.filter((item) => item !== id)
				: [...current, id],
		);

	const selectFiltered = () => {
		const ids = filteredRecipients.map((admin) => admin.id);
		setSelected((current) => Array.from(new Set([...current, ...ids])));
	};

	const sentItems = sent.data?.items ?? [];

	return (
		<div className="flex flex-col gap-6">
			<section className="flex max-w-[44rem] flex-col gap-4 rounded-[20px] border border-panel-border/80! bg-panel-surface p-5">
				<Field>
					<div className="flex items-center justify-between gap-2">
						<FieldLabel>{t("notifications.send.title")}</FieldLabel>
						<span
							dir="ltr"
							className="text-[11px] font-medium text-panel-text-muted tabular-nums [unicode-bidi:isolate]"
						>
							{title.length}/255
						</span>
					</div>
					<Input
						maxLength={255}
						value={title}
						onChange={(e) => setTitle(e.target.value)}
					/>
				</Field>
				<Field>
					<div className="flex items-center justify-between gap-2">
						<FieldLabel>{t("notifications.send.body")}</FieldLabel>
						<span
							dir="ltr"
							className="text-[11px] font-medium text-panel-text-muted tabular-nums [unicode-bidi:isolate]"
						>
							{body.length}/1000
						</span>
					</div>
					<Textarea
						maxLength={1000}
						value={body}
						rows={4}
						onChange={(e) => setBody(e.target.value)}
					/>
				</Field>
				<Field>
					<FieldLabel>{t("notifications.send.audience")}</FieldLabel>
					<RadioGroup
						value={audience}
						onValueChange={(value) => setAudience(value as "all" | "selected")}
					>
						<div className="flex flex-wrap gap-6">
							<label className="flex cursor-pointer items-center gap-2 text-sm text-panel-text max-md:min-h-11">
								<RadioGroupItem value="all" />
								<span>{t("notifications.send.audienceAll")}</span>
							</label>
							<label className="flex cursor-pointer items-center gap-2 text-sm text-panel-text max-md:min-h-11">
								<RadioGroupItem value="selected" />
								<span>{t("notifications.send.audienceSelected")}</span>
							</label>
						</div>
					</RadioGroup>
				</Field>

				{audience === "selected" ? (
					<div className="flex flex-col gap-2.5 rounded-[14px] border border-panel-border/80! bg-panel-elevated/35 p-3">
						<div className="flex flex-wrap items-center gap-2">
							<div className="relative min-w-[180px] flex-1">
								<Search className="pointer-events-none absolute top-1/2 start-3 size-3.5 -translate-y-1/2 text-panel-text-muted" />
								<Input
									value={adminSearch}
									onChange={(e) => setAdminSearch(e.target.value)}
									placeholder={t("notifications.send.searchRecipients")}
									className="h-9 ps-8 text-xs"
								/>
							</div>
							<Button
								type="button"
								variant="outline"
								size="sm"
								disabled={filteredRecipients.length === 0}
								onClick={selectFiltered}
								className="h-9 rounded-[12px] border-panel-border/80! text-xs font-semibold max-md:min-h-11"
							>
								{t("notifications.send.selectFiltered")}
							</Button>
							{selected.length > 0 ? (
								<Button
									type="button"
									variant="ghost"
									size="sm"
									onClick={() => setSelected([])}
									className="h-9 rounded-[12px] text-xs font-semibold max-md:min-h-11"
								>
									{t("clear")}
								</Button>
							) : null}
						</div>
						<div className="flex max-h-[240px] flex-col gap-1.5 overflow-y-auto px-1">
							{filteredRecipients.map((admin) => (
								<label
									key={admin.id}
									className="flex cursor-pointer items-center gap-2.5 rounded-[10px] px-2 py-1.5 text-sm text-panel-text transition-colors min-[769px]:hover:bg-panel-elevated/70 max-md:min-h-11"
								>
									<Checkbox
										checked={selected.includes(admin.id)}
										onCheckedChange={() => toggle(admin.id)}
									/>
									<span className="truncate font-medium">{admin.username}</span>
									<span className="ms-auto shrink-0 text-[11px] font-medium text-panel-text-muted">
										{t(`admins.role.${admin.role}`, {
											defaultValue: admin.role,
										})}
									</span>
								</label>
							))}
						</div>
					</div>
				) : null}

				<div>
					<Button
						disabled={
							!title.trim() ||
							!body.trim() ||
							(audience === "selected" && selected.length === 0)
						}
						onClick={() =>
							sendMutation.mutate({
								title,
								body,
								audience,
								admin_ids: selected,
							})
						}
						loading={sendMutation.isPending}
						className="h-9 rounded-[12px] px-4 text-xs font-semibold max-md:min-h-11"
					>
						<Send className="size-3.5" />
						<span>{t("notifications.send.submit")}</span>
					</Button>
				</div>
			</section>

			<section className="flex flex-col gap-3">
				<h2 className="text-[14px] font-bold tracking-[-0.01em] text-panel-text">
					{t("notifications.send.history")}
				</h2>
				{sentItems.length === 0 ? (
					<div className="rounded-[16px] border border-panel-border/80! bg-panel-surface px-5 py-8 text-center text-[13px] text-panel-text-muted">
						{t("notifications.send.historyEmpty")}
					</div>
				) : (
					<div className="flex flex-col gap-2.5">
						{sentItems.map((item) => (
							<article
								key={item.id}
								className="rounded-[16px] border border-panel-border/80! bg-panel-surface p-4"
							>
								<div className="flex items-start justify-between gap-2">
									<h3 className="text-[13.5px] font-semibold text-panel-text">
										{item.title}
									</h3>
									<time
										dir="ltr"
										className="shrink-0 whitespace-nowrap text-[11px] font-medium text-panel-text-muted rb-tabular tabular-nums [unicode-bidi:isolate]"
									>
										{formatTime(item.created_at, isFa)}
									</time>
								</div>
								<p className="mt-1.5 whitespace-pre-wrap text-[13px] leading-relaxed text-panel-text-secondary">
									{item.body}
								</p>
								<div className="mt-3 flex items-center justify-between gap-2 border-t border-panel-border/50! pt-2.5">
									<p className="text-[11.5px] font-medium text-panel-text-muted rb-tabular tabular-nums">
										{t("notifications.send.readCount", {
											read: item.read,
											total: item.recipients,
										})}
									</p>
									<Button
										onClick={() => setPendingDeleteSentId(item.id)}
										variant="ghost"
										size="xs"
										aria-label={t("delete")}
										className="h-8 rounded-[10px] px-2 text-panel-danger min-[769px]:hover:bg-panel-danger/10 max-md:min-h-11 max-md:min-w-11"
									>
										<Trash2 className="size-3.5" />
									</Button>
								</div>
							</article>
						))}
					</div>
				)}
			</section>

			<ConfirmDialog
				open={pendingDeleteSentId !== null}
				onClose={() => setPendingDeleteSentId(null)}
				onConfirm={() => {
					if (pendingDeleteSentId !== null) {
						deleteSentMutation.mutate(pendingDeleteSentId);
					}
				}}
				title={t("notifications.send.deleteTitle")}
				description={t("notifications.send.deleteConfirm")}
				confirmLabel={t("delete")}
				colorScheme="red"
				loading={deleteSentMutation.isPending}
			/>
		</div>
	);
};

const RuleEditor = ({ rule }: { rule: NotificationRule }) => {
	const { t } = useTranslation();
	const queryClient = useQueryClient();
	const [enabled, setEnabled] = useState(rule.enabled);
	const [threshold, setThreshold] = useState(String(rule.threshold));

	useEffect(() => {
		setEnabled(rule.enabled);
		setThreshold(String(rule.threshold));
	}, [rule.enabled, rule.threshold]);

	const save = useMutation({
		mutationFn: (payload: { enabled: boolean; threshold: number }) =>
			updateNotificationRule(rule.key, payload),
		onSuccess: () => {
			toast.success(t("notifications.rules.saved"));
			queryClient.invalidateQueries({ queryKey: ["notifications", "rules"] });
		},
		onError: (error) => {
			toast.error(getAPIErrorMessage(error) ?? t("notifications.rules.failed"));
		},
	});

	const maxThreshold = rule.unit === "percent" ? 100 : 365;
	const submit = () => {
		const numeric = Number(threshold);
		if (
			rule.unit !== "none" &&
			(!threshold.trim() ||
				!Number.isInteger(numeric) ||
				numeric < 1 ||
				numeric > maxThreshold)
		) {
			toast.error(
				t("notifications.rules.invalidThreshold", {
					min: 1,
					max: maxThreshold,
				}),
			);
			return;
		}
		save.mutate({
			enabled: rule.mandatory ? true : enabled,
			threshold: rule.unit === "none" ? 0 : numeric,
		});
	};

	const resetToDefaults = () => {
		if (save.isPending) return;
		save.mutate({
			enabled: rule.mandatory ? true : rule.default_enabled,
			threshold: rule.unit === "none" ? 0 : rule.default_threshold,
		});
	};

	return (
		<article className="flex flex-col gap-3.5 rounded-[16px] border border-panel-border/80! bg-panel-surface p-4">
			<div className="flex flex-wrap items-start justify-between gap-3">
				<div className="flex min-w-0 items-center gap-2.5">
					<span className="flex size-8 shrink-0 items-center justify-center rounded-[10px] bg-panel-elevated text-panel-text-secondary">
						<Bell className="size-4" strokeWidth={1.75} />
					</span>
					<div className="min-w-0">
						<h3 className="text-[14px] font-semibold tracking-[-0.01em] text-panel-text">
							{t(`notifications.rules.name.${rule.key}`)}
						</h3>
						<p className="text-[11.5px] text-panel-text-muted">
							{t(
								rule.recipients === "admin"
									? "notifications.rules.recipientsAdmin"
									: "notifications.rules.recipientsOperators",
							)}
						</p>
					</div>
				</div>
				<div className="flex items-center gap-2">
					<span className="text-[12.5px] font-medium text-panel-text-secondary">
						{rule.mandatory
							? t("notifications.rules.mandatory")
							: t("notifications.rules.enabled")}
					</span>
					<Switch
						checked={rule.mandatory ? true : enabled}
						disabled={rule.mandatory}
						onCheckedChange={(checked: boolean) => setEnabled(checked)}
					/>
				</div>
			</div>

			{rule.unit !== "none" ? (
				<Field className="max-w-[220px]">
					<FieldLabel>
						{t("notifications.rules.threshold")} (
						{rule.unit === "percent"
							? t("notifications.rules.unitPercent")
							: t("notifications.rules.unitDays")}
						)
					</FieldLabel>
					<Input
						dir="ltr"
						type="number"
						min={1}
						max={maxThreshold}
						value={threshold}
						onChange={(e) => setThreshold(e.target.value)}
						className="h-9 rounded-[12px] rb-tabular tabular-nums"
					/>
				</Field>
			) : null}

			<div className="flex flex-wrap items-center gap-2 border-t border-panel-border/50! pt-3">
				<Button
					onClick={submit}
					size="sm"
					disabled={save.isPending}
					loading={save.isPending}
					className="h-8 rounded-[12px] px-3.5 text-xs font-semibold max-md:min-h-11"
				>
					{t("notifications.rules.save")}
				</Button>
				<Button
					onClick={resetToDefaults}
					disabled={save.isPending}
					variant="outline"
					size="sm"
					className="h-8 rounded-[12px] border-panel-border/80! px-3 text-xs font-semibold max-md:min-h-11"
				>
					<RotateCcw className="size-3.5" />
					<span>{t("notifications.rules.reset")}</span>
				</Button>
			</div>
		</article>
	);
};

const RulesPanel = () => {
	const { t } = useTranslation();
	const rules = useQuery({
		queryKey: ["notifications", "rules"],
		queryFn: () => getNotificationRules(),
	});

	return (
		<div className="flex flex-col gap-3.5">
			<p className="text-[13px] text-panel-text-secondary">
				{t("notifications.rules.description")}
			</p>
			<div className="grid grid-cols-1 gap-3 md:grid-cols-2">
				{(rules.data?.items ?? []).map((rule) => (
					<RuleEditor key={rule.key} rule={rule} />
				))}
			</div>
		</div>
	);
};

export default function NotificationsPage() {
	const { t } = useTranslation();
	const { userData, getUserIsPending } = useGetUser();
	const canSend =
		userData.role === AdminRole.Sudo || userData.role === AdminRole.FullAccess;
	const isFullAccess = userData.role === AdminRole.FullAccess;
	const [tab, setTab] = useState<"inbox" | "send" | "rules">("inbox");
	const sections = [
		{
			id: "inbox" as const,
			label: t("notifications.tabs.inbox"),
			visible: true,
		},
		{
			id: "send" as const,
			label: t("notifications.tabs.send"),
			visible: canSend,
		},
		{
			id: "rules" as const,
			label: t("notifications.tabs.rules"),
			visible: isFullAccess,
		},
	].filter((section) => section.visible);
	const current = sections.some((section) => section.id === tab)
		? tab
		: "inbox";

	if (getUserIsPending) {
		return <PageLoadingSkeleton />;
	}

	return (
		<div className="flex flex-col gap-4 pb-6 min-[769px]:pb-1">
			<PageHeader
				title={t("notifications.menu")}
				description={t("notifications.description")}
			/>
			<TabSystem
				tabs={sections.map((section) => ({
					value: section.id,
					label: section.label,
					isActive: current === section.id,
					onClick: () => setTab(section.id),
				}))}
				className="overflow-x-auto overflow-y-hidden max-w-full master-settings-tabs"
			/>
			{current === "inbox" && <InboxPanel />}
			{current === "send" && <SendPanel />}
			{current === "rules" && <RulesPanel />}
		</div>
	);
}
