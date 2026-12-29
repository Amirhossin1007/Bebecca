import { Button } from "components/ui/button";
import { Checkbox } from "components/ui/checkbox";
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogFooter,
	DialogHeader,
	DialogTitle,
} from "components/ui/dialog";
import { Input } from "components/ui/input";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "components/ui/tabs";
import { cn } from "lib/cn";
import {
	ChevronDown,
	ChevronUp,
	Columns3,
	GripVertical,
	Lock,
	Monitor,
	RotateCcw,
	Search,
	Smartphone,
} from "lucide-react";
import { type DragEvent, type FC, useMemo, useState } from "react";
import { useTranslation } from "react-i18next";
import {
	defaultUserView,
	getAutoDesktopOptionalFields,
	type UserViewFieldId,
	type UserViewPreferences,
} from "./userViewPreferences";

type CustomizeUserViewProps = {
	value: UserViewPreferences;
	allowedFields: UserViewFieldId[];
	viewportWidth: number;
	onApply: (next: UserViewPreferences) => void;
	triggerClassName?: string;
};

type SectionKey = "desktop" | "mobileExpanded";

const moveItem = <T,>(items: T[], from: number, to: number): T[] => {
	if (from < 0 || to < 0 || from >= items.length || to >= items.length) {
		return items;
	}
	const copy = [...items];
	const [moved] = copy.splice(from, 1);
	copy.splice(to, 0, moved);
	return copy;
};

export const CustomizeUserView: FC<CustomizeUserViewProps> = ({
	value,
	allowedFields,
	viewportWidth,
	onApply,
	triggerClassName,
}) => {
	const { t, i18n } = useTranslation();
	const isRTL = i18n.dir(i18n.language) === "rtl";
	const [open, setOpen] = useState(false);
	const [draft, setDraft] = useState<UserViewPreferences>(value);
	const [section, setSection] = useState<SectionKey>("desktop");
	const [search, setSearch] = useState("");
	const [draggedId, setDraggedId] = useState<UserViewFieldId | null>(null);
	const [dragOverId, setDragOverId] = useState<UserViewFieldId | null>(null);

	const isMobileTab = section === "mobileExpanded";

	const selectedFields = useMemo(
		() => draft[section].filter((id) => allowedFields.includes(id)),
		[allowedFields, draft, section],
	);

	const orderedFields = useMemo(
		() => [
			...selectedFields,
			...allowedFields.filter((id) => !selectedFields.includes(id)),
		],
		[allowedFields, selectedFields],
	);

	const visibleFields = useMemo(() => {
		const query = search.trim().toLocaleLowerCase();
		if (!query) return orderedFields;
		return orderedFields.filter((id) =>
			t(`usersView.fields.${id}`).toLocaleLowerCase().includes(query),
		);
	}, [orderedFields, search, t]);

	const autoPreviewFields = useMemo(
		() => getAutoDesktopOptionalFields(viewportWidth, allowedFields),
		[allowedFields, viewportWidth],
	);

	const previewDesktopFields =
		draft.mode === "custom"
			? draft.desktop.filter((id) => allowedFields.includes(id))
			: autoPreviewFields;

	const previewMobileFields = draft.mobileExpanded.filter((id) =>
		allowedFields.includes(id),
	);

	const handleToggleField = (id: UserViewFieldId, checked: boolean) => {
		setDraft((prev) => {
			const baseList =
				section === "desktop" && prev.mode === "auto"
					? autoPreviewFields
					: prev[section];
			const nextList = checked
				? baseList.includes(id)
					? baseList
					: [...baseList, id]
				: baseList.filter((item) => item !== id);
			return {
				...prev,
				mode: section === "desktop" ? "custom" : prev.mode,
				[section]: nextList,
			};
		});
	};

	const handleMove = (id: UserViewFieldId, delta: -1 | 1) => {
		setDraft((prev) => {
			const baseList =
				section === "desktop" && prev.mode === "auto"
					? autoPreviewFields
					: prev[section];
			const from = baseList.indexOf(id);
			const to = from + delta;
			if (from < 0 || to < 0 || to >= baseList.length) return prev;
			return {
				...prev,
				mode: section === "desktop" ? "custom" : prev.mode,
				[section]: moveItem(baseList, from, to),
			};
		});
	};

	const handleDragStart = (
		event: DragEvent<HTMLElement>,
		id: UserViewFieldId,
	) => {
		setDraggedId(id);
		event.dataTransfer.effectAllowed = "move";
		event.dataTransfer.setData("text/plain", id);
	};

	const handleDrop = (
		event: DragEvent<HTMLElement>,
		targetId: UserViewFieldId,
	) => {
		event.preventDefault();
		const sourceId = draggedId;
		setDraggedId(null);
		setDragOverId(null);
		if (!sourceId || sourceId === targetId) return;
		setDraft((prev) => {
			const baseList =
				section === "desktop" && prev.mode === "auto"
					? autoPreviewFields
					: prev[section];
			const from = baseList.indexOf(sourceId);
			const to = baseList.indexOf(targetId);
			if (from < 0 || to < 0) return prev;
			return {
				...prev,
				mode: section === "desktop" ? "custom" : prev.mode,
				[section]: moveItem(baseList, from, to),
			};
		});
	};

	const effectiveSelected =
		!isMobileTab && draft.mode === "auto" ? autoPreviewFields : selectedFields;
	const effectiveOrdered = [
		...effectiveSelected,
		...allowedFields.filter((id) => !effectiveSelected.includes(id)),
	];
	const effectiveVisible = search.trim()
		? effectiveOrdered.filter((id) =>
				t(`usersView.fields.${id}`)
					.toLocaleLowerCase()
					.includes(search.trim().toLocaleLowerCase()),
			)
		: visibleFields.length > 0 && isMobileTab
			? visibleFields
			: effectiveOrdered;

	const openDialog = () => {
		setDraft(value);
		setSearch("");
		setSection(
			typeof window !== "undefined" &&
				window.matchMedia("(max-width: 767px)").matches
				? "mobileExpanded"
				: "desktop",
		);
		setOpen(true);
	};

	return (
		<>
			<Button
				type="button"
				variant="outline"
				aria-label={t("usersView.customize")}
				title={t("usersView.customize")}
				onClick={openDialog}
				className={cn(
					"relative h-9 min-w-0 gap-1.5 rounded-[12px] border-panel-border bg-panel-surface px-2.5 text-xs font-medium text-panel-text-secondary shadow-2xs min-[769px]:hover:border-panel-border-strong min-[769px]:hover:bg-panel-elevated/70 min-[769px]:hover:text-panel-text max-md:h-11 max-sm:justify-center sm:px-3 sm:text-[13px]",
					value.mode === "custom" &&
						"border-panel-accent/40 bg-panel-accent/10 text-panel-accent min-[769px]:hover:border-panel-accent/60 min-[769px]:hover:bg-panel-accent/15 min-[769px]:hover:text-panel-accent-hover",
					triggerClassName,
				)}
			>
				<Columns3 aria-hidden="true" className="size-3.5 shrink-0" />
				<span className="truncate">{t("usersView.customize")}</span>
				{value.mode === "custom" ? (
					<span
						aria-hidden="true"
						className="size-1.5 shrink-0 rounded-full bg-panel-accent"
					/>
				) : null}
			</Button>

			<Dialog open={open} onOpenChange={setOpen}>
				<DialogContent
					dir={isRTL ? "rtl" : "ltr"}
					className="flex max-h-[90dvh] w-[calc(100%-1.5rem)] max-w-[780px] flex-col gap-0 overflow-hidden rounded-[20px] border border-panel-border bg-panel-surface p-0 text-panel-text sm:max-w-[780px]"
				>
					<DialogHeader className="shrink-0 gap-1.5 border-b border-panel-border/70 px-5 py-4 pe-12 text-start">
						<div className="flex flex-wrap items-center gap-2">
							<DialogTitle className="text-base font-bold text-panel-text">
								{t("usersView.customize")}
							</DialogTitle>
							<span
								className={cn(
									"inline-flex items-center rounded-[10px] px-2 py-0.5 text-[11px] font-semibold",
									draft.mode === "custom"
										? "bg-panel-accent/12 text-panel-accent"
										: "bg-panel-elevated text-panel-text-secondary",
								)}
							>
								{t(
									draft.mode === "custom"
										? "usersView.modeCustom"
										: "usersView.modeAuto",
								)}
							</span>
						</div>
						<DialogDescription className="text-xs leading-relaxed text-panel-text-muted">
							{t("usersView.description")}
						</DialogDescription>
					</DialogHeader>

					<Tabs
						dir={isRTL ? "rtl" : "ltr"}
						value={isMobileTab ? "mobile" : "desktop"}
						onValueChange={(next) => {
							setSection(next === "mobile" ? "mobileExpanded" : "desktop");
							setSearch("");
						}}
						className="flex min-h-0 flex-1 flex-col gap-0"
					>
						<div className="shrink-0 px-5 pt-3.5">
							<TabsList className="grid w-full grid-cols-2 rounded-[12px] bg-panel-elevated/60 p-1">
								<TabsTrigger
									value="desktop"
									className="gap-1.5 rounded-[9px] text-xs font-semibold max-md:min-h-11"
								>
									<Monitor aria-hidden="true" className="size-3.5" />
									<span>{t("usersView.desktop")}</span>
								</TabsTrigger>
								<TabsTrigger
									value="mobile"
									className="gap-1.5 rounded-[9px] text-xs font-semibold max-md:min-h-11"
								>
									<Smartphone aria-hidden="true" className="size-3.5" />
									<span>{t("usersView.mobile")}</span>
								</TabsTrigger>
							</TabsList>
						</div>

						<TabsContent
							value={isMobileTab ? "mobile" : "desktop"}
							className="m-0 min-h-0 flex-1 space-y-3.5 overflow-y-auto overscroll-contain px-5 py-4"
						>
							<div className="space-y-1.5">
								<p className="text-[11px] font-semibold text-panel-text-secondary">
									{t("usersView.preview")}
								</p>
								{isMobileTab ? (
									<div className="rounded-[14px] border border-panel-border/80 bg-panel-elevated/25 p-3">
										<div className="flex items-center justify-between gap-2 text-xs">
											<span className="font-semibold text-panel-text">
												{t("usersTable.userColumn")}
											</span>
											<span className="rounded-[8px] bg-green-600/12 px-2 py-0.5 text-[11px] font-semibold text-green-700 dark:bg-panel-success/15 dark:text-panel-success">
												{t("status.active")}
											</span>
										</div>
										<div className="mt-2 h-1.5 w-full rounded-full bg-panel-elevated">
											<div className="h-full w-2/5 rounded-full bg-green-600 dark:bg-panel-success" />
										</div>
										{previewMobileFields.length > 0 ? (
											<dl className="mt-2.5 grid grid-cols-2 gap-x-3 gap-y-1.5 border-t border-panel-border/60 pt-2 text-[11px]">
												{previewMobileFields.map((id) => (
													<div
														key={id}
														className="flex min-w-0 flex-col gap-0.5"
													>
														<dt className="truncate text-panel-text-muted">
															{t(`usersView.fields.${id}`)}
														</dt>
														<dd className="m-0 truncate font-medium text-panel-text">
															—
														</dd>
													</div>
												))}
											</dl>
										) : (
											<p className="mt-2 text-[11px] text-panel-text-muted">
												{t("usersView.noFieldsSelected")}
											</p>
										)}
									</div>
								) : (
									<div className="overflow-x-auto rounded-[14px] border border-panel-border/80 bg-panel-elevated/25">
										<div className="flex min-w-max items-center gap-0 divide-x divide-panel-border/50 text-[11px] font-medium text-panel-text-secondary rtl:divide-x-reverse">
											<span className="bg-panel-surface px-3 py-2 font-semibold text-panel-text">
												{t("usersTable.userColumn")}
											</span>
											<span className="bg-panel-surface px-3 py-2 font-semibold text-panel-text">
												{t("usersTable.statusAndExpire")}
											</span>
											<span className="bg-panel-surface px-3 py-2 font-semibold text-panel-text">
												{t("usersTable.usageColumn")}
											</span>
											{previewDesktopFields.map((id) => (
												<span key={id} className="px-3 py-2 text-panel-accent">
													{t(`usersView.fields.${id}`)}
												</span>
											))}
											<span className="bg-panel-surface px-3 py-2 font-semibold text-panel-text">
												{t("actions")}
											</span>
										</div>
									</div>
								)}
							</div>

							<div className="flex items-start justify-between gap-3 rounded-[12px] border border-panel-border/70 bg-panel-elevated/30 px-3 py-2.5 text-xs leading-relaxed text-panel-text-secondary">
								<div className="space-y-0.5">
									<p className="font-medium text-panel-text">
										{t(
											isMobileTab
												? "usersView.fixedMobile"
												: "usersView.fixedDesktop",
										)}
									</p>
									<p className="text-[11px] text-panel-text-muted">
										{t(
											isMobileTab
												? "usersView.mobileHint"
												: draft.mode === "custom"
													? "usersView.customHint"
													: "usersView.autoHint",
										)}
									</p>
								</div>
								<Lock
									aria-hidden="true"
									className="mt-0.5 size-3.5 shrink-0 text-panel-text-muted"
								/>
							</div>

							<div className="relative">
								<Search
									aria-hidden="true"
									className="pointer-events-none absolute start-3 top-1/2 size-4 -translate-y-1/2 text-panel-text-muted"
								/>
								<Input
									value={search}
									onChange={(event) => setSearch(event.target.value)}
									placeholder={t("usersView.search")}
									aria-label={t("usersView.search")}
									className="h-9 rounded-[12px] border-panel-border bg-panel-surface ps-9 text-xs max-md:h-11 max-md:text-base"
								/>
							</div>

							<ul className="m-0 list-none divide-y divide-panel-border/60 rounded-[14px] border border-panel-border/80 bg-panel-surface p-0">
								{effectiveVisible.length === 0 ? (
									<li className="p-4 text-center text-xs text-panel-text-muted">
										{t("noResults")}
									</li>
								) : (
									effectiveVisible.map((id) => {
										const isChecked = effectiveSelected.includes(id);
										const selectedIndex = effectiveSelected.indexOf(id);
										const canMoveUp = isChecked && selectedIndex > 0;
										const canMoveDown =
											isChecked &&
											selectedIndex >= 0 &&
											selectedIndex < effectiveSelected.length - 1;
										const label = t(`usersView.fields.${id}`);
										return (
											<li
												key={id}
												draggable={isChecked}
												onDragStart={(event) =>
													isChecked && handleDragStart(event, id)
												}
												onDragOver={(event) => {
													if (!isChecked || !draggedId || draggedId === id) {
														return;
													}
													event.preventDefault();
													setDragOverId(id);
												}}
												onDragLeave={() => {
													if (dragOverId === id) setDragOverId(null);
												}}
												onDrop={(event) => isChecked && handleDrop(event, id)}
												onDragEnd={() => {
													setDraggedId(null);
													setDragOverId(null);
												}}
												className={cn(
													"flex items-center gap-2 px-3 py-2 transition-[background-color,border-color] duration-150",
													draggedId === id && "opacity-50",
													dragOverId === id &&
														"bg-panel-accent/10 shadow-[inset_0_2px_0_0_var(--rb-panel-accent)]",
												)}
											>
												<label className="flex min-h-8 min-w-0 flex-1 cursor-pointer touch-manipulation items-center gap-2.5 text-[13px] font-medium text-panel-text max-md:min-h-11">
													<Checkbox
														checked={isChecked}
														onCheckedChange={(checked) =>
															handleToggleField(id, checked === true)
														}
													/>
													<span className="truncate">{label}</span>
												</label>
												{isChecked ? (
													<div className="flex shrink-0 items-center gap-0.5">
														<Button
															type="button"
															variant="ghost"
															size="icon-xs"
															disabled={!canMoveUp}
															onClick={() => handleMove(id, -1)}
															aria-label={`${t("usersView.moveUp")}: ${label}`}
															className="rounded-[8px] text-panel-text-muted min-[769px]:hover:bg-panel-elevated min-[769px]:hover:text-panel-text max-md:size-11"
														>
															<ChevronUp
																aria-hidden="true"
																className="size-3.5"
															/>
														</Button>
														<Button
															type="button"
															variant="ghost"
															size="icon-xs"
															disabled={!canMoveDown}
															onClick={() => handleMove(id, 1)}
															aria-label={`${t("usersView.moveDown")}: ${label}`}
															className="rounded-[8px] text-panel-text-muted min-[769px]:hover:bg-panel-elevated min-[769px]:hover:text-panel-text max-md:size-11"
														>
															<ChevronDown
																aria-hidden="true"
																className="size-3.5"
															/>
														</Button>
														<span
															aria-hidden="true"
															title={t("usersView.dragHandle")}
															className="hidden size-7 cursor-grab items-center justify-center rounded-[8px] text-panel-text-muted active:cursor-grabbing md:inline-flex"
														>
															<GripVertical
																aria-hidden="true"
																className="size-3.5"
															/>
														</span>
													</div>
												) : null}
											</li>
										);
									})
								)}
							</ul>
						</TabsContent>
					</Tabs>

					<div className="flex shrink-0 flex-wrap items-center justify-between gap-2 border-t border-panel-border/70 px-5 py-3.5">
						<Button
							type="button"
							variant="ghost"
							size="sm"
							onClick={() => setDraft(defaultUserView())}
							className="h-9 gap-1.5 rounded-[12px] text-xs font-semibold text-panel-text-secondary min-[769px]:hover:bg-panel-elevated min-[769px]:hover:text-panel-text max-md:min-h-11"
						>
							<RotateCcw aria-hidden="true" className="size-3.5" />
							<span>{t("usersView.resetAuto")}</span>
						</Button>
						<DialogFooter className="flex-row items-center gap-2 sm:justify-end">
							<Button
								type="button"
								variant="outline"
								size="sm"
								onClick={() => setOpen(false)}
								className="h-9 rounded-[12px] border-panel-border/85 bg-transparent px-4 text-xs font-semibold text-panel-text-secondary min-[769px]:hover:bg-panel-elevated min-[769px]:hover:text-panel-text max-md:min-h-11"
							>
								{t("cancel")}
							</Button>
							<Button
								type="button"
								size="sm"
								onClick={() => {
									onApply(draft);
									setOpen(false);
								}}
								className="h-9 rounded-[12px] bg-panel-accent px-5 text-xs font-semibold text-white min-[769px]:hover:bg-panel-accent-hover min-[769px]:hover:text-white max-md:min-h-11"
							>
								{t("apply")}
							</Button>
						</DialogFooter>
					</div>
				</DialogContent>
			</Dialog>
		</>
	);
};
