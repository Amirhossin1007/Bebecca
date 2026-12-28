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
	const inbox = useQuery({
		queryKey: ["notifications", "inbox", filter, offset],
		queryFn: () =>
			getNotifications({
				limit: INBOX_PAGE_SIZE,
				offset,
				unread_only: filter === "unread" ? true : undefined,
			}),
	});
	const [selected, setSelected] = useState<number[]>([]);
	const [pendingDelete, setPendingDelete] = useState<number[] | "all" | null>(
		null,
	);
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
		onSuccess: () => {
			setPendingDelete(null);
			setOffset(0);
			return refresh();
		},
		onError: (error) =>
			toast.error(
				getAPIErrorMessage(error) ?? t("notifications.inbox.deleteFailed"),
			),
	});
	const items = inbox.data?.items ?? [];
	const total = inbox.data?.total ?? 0;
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
			<div className="flex flex-row flex-wrap items-center justify-between gap-2 rounded-[14px] border border-panel-border/80! bg-panel-surface px-4 py-2.5">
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
					<div className="flex items-center rounded-[10px] border border-panel-border! bg-panel-elevated/50 p-0.5">
						<button
							type="button"
							onClick={() => {
								setFilter("all");
								setOffset(0);
								setSelected([]);
							}}
							className={cn(
								"rounded-[8px] px-2.5 py-1 text-xs font-semibold transition-colors max-md:min-h-11",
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
								"rounded-[8px] px-2.5 py-1 text-xs font-semibold transition-colors max-md:min-h-11",
								filter === "unread"
									? "bg-panel-surface text-panel-text shadow-xs"
									: "text-panel-text-muted min-[769px]:hover:text-panel-text",
							)}
						>
							{t("notifications.inbox.filterUnread")}
						</button>
					</div>
					<p className="text-[13px] font-medium text-panel-text-secondary">
						{t("notifications.inbox.summary", {
							unread: inbox.data?.unread ?? 0,
							total,
						})}
					</p>
				</div>
				<div className="flex flex-wrap items-center gap-2">
					<Button
						disabled={!inbox.data?.unread}
						onClick={() => markAll.mutate()}
						variant="outline"
						size="sm"
						loading={markAll.isPending}
						className="h-8 rounded-[10px] border-panel-border! text-xs font-semibold max-md:min-h-11"
					>
						<CheckCheck className="size-3.5 text-panel-accent" />
						<span>{t("notifications.inbox.markAllRead")}</span>
					</Button>
					<Button
						disabled={!total}
						onClick={() => setPendingDelete("all")}
						variant="outline"
						size="sm"
						className="h-8 rounded-[10px] border-panel-border! text-xs font-semibold text-panel-danger max-md:min-h-11"
					>
						<Trash2 className="size-3.5" />
						<span>{t("notifications.inbox.deleteAll")}</span>
					</Button>
				</div>
			</div>
			{items.length === 0 && (
				<div className="flex flex-col items-center justify-center gap-2 rounded-[16px] border border-panel-border! bg-panel-surface px-6 py-10 text-center">
					<span className="flex size-10 items-center justify-center rounded-[12px] bg-panel-elevated text-panel-text-muted">
						<MailOpen className="size-5" strokeWidth={1.75} />
					</span>
					<p className="text-[13px] font-medium text-panel-text-muted">
						{t("notifications.inbox.empty")}
					</p>
				</div>
			)}
			<div className="flex flex-col gap-2.5">
				{items.map((item) => {
					const isUnread = item.read_at === null;
					return (
						<div
							key={item.id}
							className={cn(
								"rounded-[16px] border p-4 transition-colors",
								isUnread
									? "border-panel-border-strong! bg-panel-elevated/60"
									: "border-panel-border! bg-panel-surface",
							)}
						>
							<div className="mb-1.5 flex flex-row items-start justify-between gap-3">
								<div className="flex min-w-0 flex-wrap items-center gap-2">
									<Checkbox
										checked={selected.includes(item.id)}
										onCheckedChange={() => toggle(item.id)}
										aria-label={item.title}
									/>
									{isUnread ? (
										<span className="size-2 shrink-0 rounded-full bg-panel-accent" />
									) : null}
									<p className="text-[14px] font-bold text-panel-text">
										{item.title}
									</p>
									{isUnread && (
										<Badge className="rounded-full bg-panel-accent/14 text-panel-accent">
											{t("notifications.inbox.unread")}
										</Badge>
									)}
								</div>
								<p
									dir="ltr"
									className="shrink-0 whitespace-nowrap text-[11px] font-medium text-panel-text-muted tabular-nums [unicode-bidi:isolate]"
								>
									{formatTime(item.created_at, isFa)}
								</p>
							</div>
							<p className="whitespace-pre-wrap text-[13px] leading-relaxed text-panel-text-secondary">
								{item.body}
							</p>
							<div className="mt-3 flex flex-row flex-wrap items-center justify-between gap-2">
								<p className="text-[11.5px] font-medium text-panel-text-muted">
									{t("notifications.inbox.from", {
										sender: item.sender_username,
									})}
								</p>
								<div className="flex items-center gap-1">
									{isUnread && (
										<Button
											onClick={() => markOne.mutate(item.id)}
											variant="ghost"
											size="xs"
											loading={markOne.isPending}
											className="h-8 rounded-[9px] px-2.5 text-[11.5px] font-semibold max-md:min-h-11"
										>
											<Check className="size-3.5 text-panel-accent" />
											<span>{t("notifications.inbox.markRead")}</span>
										</Button>
									)}
									<Button
										onClick={() => setPendingDelete([item.id])}
										variant="ghost"
										size="xs"
										aria-label={t("delete")}
										className="h-8 rounded-[9px] px-2 text-panel-danger min-[769px]:hover:bg-panel-danger/10 max-md:min-h-11 max-md:min-w-11"
									>
										<Trash2 className="size-3.5" />
									</Button>
								</div>
							</div>
						</div>
					);
				})}
			</div>
			{(hasPrev || hasNext) && (
				<div className="flex items-center justify-between gap-2 rounded-[14px] border border-panel-border/80! bg-panel-surface px-4 py-2.5">
					<Button
						variant="outline"
						size="sm"
						disabled={!hasPrev}
						onClick={() => {
							setOffset((prev) => Math.max(0, prev - INBOX_PAGE_SIZE));
							setSelected([]);
						}}
						className="h-8 rounded-[10px] border-panel-border! text-xs font-semibold max-md:min-h-11"
					>
						{t("notifications.pagination.prev")}
					</Button>
					<span
						dir="ltr"
						className="text-xs font-medium text-panel-text-muted tabular-nums [unicode-bidi:isolate]"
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
						className="h-8 rounded-[10px] border-panel-border! text-xs font-semibold max-md:min-h-11"
					>
						{t("notifications.pagination.next")}
					</Button>
				</div>
			)}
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
	const recipients = useQuery({
		queryKey: ["notifications", "recipients"],
		queryFn: () => getNotificationRecipients(),
	});
	const sent = useQuery({
		queryKey: ["notifications", "sent"],
		queryFn: () => getSentNotifications(),
	});
	const [title, setTitle] = useState("");
	const [body, setBody] = useState("");
	const [audience, setAudience] = useState<"all" | "selected">("all");
	const [selected, setSelected] = useState<number[]>([]);
	const [adminSearch, setAdminSearch] = useState("");
	const [pendingDeleteSentId, setPendingDeleteSentId] = useState<number | null>(
		null,
	);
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
	const mutation = useMutation({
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

	const toggle = (id: number) => {
		setSelected((current) =>
			current.includes(id)
				? current.filter((item) => item !== id)
				: [...current, id],
		);
	};

	const selectFiltered = () => {
		const ids = filteredRecipients.map((admin) => admin.id);
		setSelected((current) => Array.from(new Set([...current, ...ids])));
	};

	return (
		<div className="flex flex-col gap-6">
			<div className="flex flex-col gap-4 max-w-[42rem]">
				<Field>
					<FieldLabel>{t("notifications.send.title")}</FieldLabel>
					<Input value={title} onChange={(e) => setTitle(e.target.value)} />
				</Field>
				<Field>
					<FieldLabel>{t("notifications.send.body")}</FieldLabel>
					<Textarea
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
						<div className="flex flex-row gap-6">
							<label className="flex cursor-pointer items-center gap-2 text-sm">
								<RadioGroupItem value="all" />
								<span>{t("notifications.send.audienceAll")}</span>
							</label>
							<label className="flex cursor-pointer items-center gap-2 text-sm">
								<RadioGroupItem value="selected" />
								<span>{t("notifications.send.audienceSelected")}</span>
							</label>
						</div>
					</RadioGroup>
				</Field>
				{audience === "selected" && (
					<div className="flex flex-col gap-2.5 rounded-[14px] border border-panel-border! bg-panel-surface p-3">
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
								className="h-9 rounded-[10px] border-panel-border! text-xs font-semibold max-md:min-h-11"
							>
								{t("notifications.send.selectFiltered")}
							</Button>
							{selected.length > 0 && (
								<Button
									type="button"
									variant="ghost"
									size="sm"
									onClick={() => setSelected([])}
									className="h-9 rounded-[10px] text-xs font-semibold max-md:min-h-11"
								>
									{t("clear")}
								</Button>
							)}
						</div>
						<div className="flex max-h-[240px] flex-col gap-2 overflow-y-auto px-1">
							{filteredRecipients.map((admin) => (
								<label
									key={admin.id}
									className="flex cursor-pointer items-center gap-2 text-sm text-panel-text"
								>
									<Checkbox
										checked={selected.includes(admin.id)}
										onCheckedChange={() => toggle(admin.id)}
									/>
									<span>
										{admin.username}
										<span className="ms-2 text-[0.75rem] text-panel-text-muted">
											{t(`admins.role.${admin.role}`, {
												defaultValue: admin.role,
											})}
										</span>
									</span>
								</label>
							))}
						</div>
					</div>
				)}
				<div className="flex flex-row items-center gap-2">
					<Button
						disabled={
							!title.trim() ||
							!body.trim() ||
							(audience === "selected" && selected.length === 0)
						}
						onClick={() =>
							mutation.mutate({
								title,
								body,
								audience,
								admin_ids: selected,
							})
						}
						loading={mutation.isPending}
						className="h-9 rounded-[12px] px-4 text-xs font-semibold max-md:min-h-11"
					>
						<Send className="size-3.5" />
						<span>{t("notifications.send.submit")}</span>
					</Button>
				</div>
			</div>
			<hr className="w-full border-0 border-b border-panel-border! opacity-60" />
			<div className="flex flex-col gap-3">
				<p className="text-[14px] font-bold text-panel-text">
					{t("notifications.send.history")}
				</p>
				{(sent.data?.items ?? []).length === 0 && (
					<p className="text-[13px] text-panel-text-muted">
						{t("notifications.send.historyEmpty")}
					</p>
				)}
				{(sent.data?.items ?? []).map((item) => (
					<div
						key={item.id}
						className="rounded-[16px] border border-panel-border! bg-panel-surface p-3.5"
					>
						<div className="flex flex-row items-center justify-between gap-2">
							<p className="text-[13px] font-bold text-panel-text">
								{item.title}
							</p>
							<p
								dir="ltr"
								className="shrink-0 text-[11px] font-medium text-panel-text-muted tabular-nums [unicode-bidi:isolate]"
							>
								{formatTime(item.created_at, isFa)}
							</p>
						</div>
						<p className="mt-1 whitespace-pre-wrap text-[13px] leading-relaxed text-panel-text-secondary">
							{item.body}
						</p>
						<div className="mt-2 flex items-center justify-between gap-2">
							<p className="text-[11.5px] font-medium text-panel-text-muted">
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
								className="h-8 rounded-[9px] px-2 text-panel-danger min-[769px]:hover:bg-panel-danger/10 max-md:min-h-11 max-md:min-w-11"
							>
								<Trash2 className="size-3.5" />
							</Button>
						</div>
					</div>
				))}
			</div>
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
		mutationFn: (payload: {
			enabled: boolean;
			threshold: number;
			title: string;
			body: string;
		}) => updateNotificationRule(rule.key, payload),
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
			title: rule.default_title,
			body: rule.default_body,
		});
	};

	const resetToDefaults = () => {
		setEnabled(rule.mandatory ? true : rule.default_enabled);
		setThreshold(String(rule.default_threshold));
		save.mutate({
			enabled: rule.mandatory ? true : rule.default_enabled,
			threshold: rule.unit === "none" ? 0 : rule.default_threshold,
			title: rule.default_title,
			body: rule.default_body,
		});
	};

	return (
		<div className="rounded-[16px] border border-panel-border! bg-panel-surface p-4">
			<div className="mb-3 flex flex-row items-center justify-between gap-2">
				<p className="text-[14px] font-bold text-panel-text">
					{t(`notifications.rules.name.${rule.key}`)}
				</p>
				<div className="flex flex-row items-center gap-2">
					<p className="text-[13px] font-medium text-panel-text-secondary">
						{rule.mandatory
							? t("notifications.rules.mandatory")
							: t("notifications.rules.enabled")}
					</p>
					<Switch
						checked={rule.mandatory ? true : enabled}
						disabled={rule.mandatory}
						onCheckedChange={(checked: boolean) => setEnabled(checked)}
					/>
				</div>
			</div>
			<div className="flex flex-col gap-3">
				{rule.unit !== "none" && (
					<Field className="max-w-[200px]">
						<FieldLabel>
							{t("notifications.rules.threshold")} (
							{rule.unit === "percent"
								? t("notifications.rules.unitPercent")
								: t("notifications.rules.unitDays")}
							)
						</FieldLabel>
						<Input
							type="number"
							min={1}
							max={rule.unit === "percent" ? 100 : 365}
							value={threshold}
							onChange={(e) => setThreshold(e.target.value)}
						/>
					</Field>
				)}
				<p className="text-[11.5px] text-panel-text-muted">
					{t(
						rule.recipients === "admin"
							? "notifications.rules.recipientsAdmin"
							: "notifications.rules.recipientsOperators",
					)}
				</p>
				<div className="flex flex-row items-center gap-2 pt-1">
					<Button
						onClick={submit}
						size="sm"
						loading={save.isPending}
						className="h-8 rounded-[10px] text-xs font-semibold max-md:min-h-11"
					>
						{t("notifications.rules.save")}
					</Button>
					<Button
						onClick={resetToDefaults}
						variant="outline"
						size="sm"
						className="h-8 rounded-[10px] border-panel-border! text-xs font-semibold max-md:min-h-11"
					>
						<RotateCcw className="size-3.5" />
						<span>{t("notifications.rules.reset")}</span>
					</Button>
				</div>
			</div>
		</div>
	);
};

const normalizePanelLang = (language: string) => {
	const value = language.toLowerCase();
	if (value.startsWith("fa")) return "fa";
	if (value.startsWith("ru")) return "ru";
	if (value.startsWith("zh")) return "zh";
	return "en";
};

const RulesPanel = () => {
	const { t, i18n } = useTranslation();
	const lang = normalizePanelLang(i18n.language);
	const rules = useQuery({
		queryKey: ["notifications", "rules", lang],
		queryFn: () => getNotificationRules(lang),
	});
	return (
		<div className="flex flex-col gap-4">
			<p className="text-[13px] text-panel-text-secondary">
				{t("notifications.rules.description")}
			</p>
			{(rules.data?.items ?? []).map((rule) => (
				<RuleEditor key={rule.key} rule={rule} />
			))}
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
		<div className="flex flex-col gap-5">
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
