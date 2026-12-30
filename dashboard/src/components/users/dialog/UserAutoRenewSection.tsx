import { Badge } from "components/ui/badge";
import { Button } from "components/ui/button";
import {
	Collapsible,
	CollapsibleContent,
	CollapsibleTrigger,
} from "components/ui/collapsible";
import { FormField } from "components/ui/form-field";
import { cn } from "lib/cn";
import { ChevronDown, Pencil, Plus, Trash2 } from "lucide-react";
import type { Dispatch, FC, SetStateAction } from "react";
import { useTranslation } from "react-i18next";
import { UnitInput } from "./UnitInput";
import { deriveDaysFromSeconds, isDecimalDraft } from "./userDialog.helpers";
import type { AutoRenewRule, RuleDraft } from "./userDialog.types";
import { formatLocalizedNumber, isPersianLanguage } from "utils/userFormatting";

type UserAutoRenewSectionProps = {
	open: boolean;
	onOpenChange: (open: boolean) => void;
	disabled: boolean;
	rules: AutoRenewRule[];
	ruleDraft: RuleDraft | null;
	setRuleDraft: Dispatch<SetStateAction<RuleDraft | null>>;
	onStartRuleDraft: (index: number | null) => void;
	onSaveRuleDraft: () => void;
	onDeleteRule: (index: number) => void;
};

export const UserAutoRenewSection: FC<UserAutoRenewSectionProps> = ({
	open,
	onOpenChange,
	disabled,
	rules,
	ruleDraft,
	setRuleDraft,
	onStartRuleDraft,
	onSaveRuleDraft,
	onDeleteRule,
}) => {
	const { t, i18n } = useTranslation();
	const lang = i18n.resolvedLanguage || i18n.language || "en";
	const isFa = isPersianLanguage(lang);
	const dataUnit = "GB";
	const daysUnit = t("userDialog.days");

	return (
		<Collapsible
			open={open}
			onOpenChange={onOpenChange}
			className="overflow-hidden rounded-[14px] border border-panel-border/80 bg-panel-elevated/25"
		>
			<CollapsibleTrigger className="flex min-h-10 w-full cursor-pointer touch-manipulation items-center justify-between gap-2 px-3.5 py-2 text-start text-[13px] font-medium text-panel-text transition-colors duration-150 select-none min-[769px]:hover:bg-panel-elevated/45 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-panel-accent max-md:min-h-11">
				<span className="flex items-center gap-2">
					<span>{t("autoRenew.title")}</span>
					{rules.length > 0 ? (
						<Badge
							variant="secondary"
							className={cn(
								"h-5 rounded-full px-1.5 text-[11px]",
								isFa
									? "[font-variant-numeric:normal] [font-feature-settings:normal]"
									: "rb-tabular tabular-nums",
							)}
						>
							{formatLocalizedNumber(rules.length, lang, {
								useGrouping: false,
							})}
						</Badge>
					) : null}
				</span>
				<ChevronDown
					aria-hidden="true"
					className={cn(
						"size-4 shrink-0 text-panel-text-muted transition-transform duration-150 ease-[cubic-bezier(0.23,1,0.32,1)]",
						open && "rotate-180",
					)}
				/>
			</CollapsibleTrigger>
			<CollapsibleContent className="flex flex-col gap-3 border-t border-panel-border/60 px-3.5 py-3">
				{rules.length === 0 && !ruleDraft ? (
					<p className="text-[13px] text-panel-text-muted">
						{t("autoRenew.empty")}
					</p>
				) : null}

				{rules.length > 0 ? (
					<div className="divide-y divide-panel-border/60 overflow-hidden rounded-[12px] border border-panel-border/75 bg-panel-surface/70">
						{rules.map((rule, idx) => {
							const dayText = deriveDaysFromSeconds(rule.expire);
							return (
								<div key={rule.id} className="flex flex-col gap-1 px-3 py-2">
									<div className="flex items-center justify-between gap-2 text-[13px]">
										<span className="text-start font-medium text-panel-text">
											{rule.dataLimit !== null &&
											rule.dataLimit !== undefined ? (
												<span
													dir="ltr"
													className="inline-block rb-tabular tabular-nums [unicode-bidi:isolate]"
												>
													{rule.dataLimit} {dataUnit}
												</span>
											) : (
												t("userDialog.autoRenewUnlimited")
											)}{" "}
											·{" "}
											{dayText !== null ? (
												<span
													className={
														isFa
															? "[font-variant-numeric:normal] [font-feature-settings:normal]"
															: "rb-tabular tabular-nums"
													}
												>
													{formatLocalizedNumber(dayText, lang, {
														useGrouping: false,
													})}{" "}
													{daysUnit}
												</span>
											) : (
												t("userDialog.autoRenewUnlimited")
											)}
										</span>
										<div className="flex items-center gap-0.5">
											<Button
												type="button"
												variant="ghost"
												size="icon-sm"
												aria-label={t("edit")}
												disabled={disabled}
												onClick={() => onStartRuleDraft(idx)}
												className="size-8 rounded-[9px] text-panel-text-secondary min-[769px]:hover:bg-panel-elevated min-[769px]:hover:text-panel-text max-md:size-11"
											>
												<Pencil aria-hidden="true" className="size-3.5" />
											</Button>
											<Button
												type="button"
												variant="ghost"
												size="icon-sm"
												aria-label={t("delete")}
												disabled={disabled}
												onClick={() => onDeleteRule(idx)}
												className="size-8 rounded-[9px] text-red-600 dark:text-red-400 min-[769px]:hover:bg-red-500/12 min-[769px]:hover:text-red-700 dark:min-[769px]:hover:text-red-300 max-md:size-11"
											>
												<Trash2 aria-hidden="true" className="size-3.5" />
											</Button>
										</div>
									</div>
									{idx > 0 ? (
										<p className="text-xs text-panel-text-muted">
											{t("autoRenew.queuedNote")}
										</p>
									) : null}
								</div>
							);
						})}
					</div>
				) : null}

				{ruleDraft ? (
					<div className="grid grid-cols-1 gap-3 rounded-[12px] border border-panel-border/80 bg-panel-surface/75 p-3 sm:grid-cols-2">
						<FormField label={t("userDialog.autoRenewDataLimit")}>
							<UnitInput
								value={ruleDraft.data}
								unit={dataUnit}
								disabled={disabled}
								onChange={(raw) => {
									if (raw === "" || isDecimalDraft(raw)) {
										setRuleDraft((draft) => draft && { ...draft, data: raw });
									}
								}}
							/>
						</FormField>
						<FormField label={t("userDialog.autoRenewTimeLimit")}>
							<UnitInput
								value={ruleDraft.days}
								unit={daysUnit}
								integer
								disabled={disabled}
								onChange={(raw) => {
									if (raw === "" || isDecimalDraft(raw)) {
										setRuleDraft((draft) => draft && { ...draft, days: raw });
									}
								}}
							/>
						</FormField>
						<div className="flex flex-wrap gap-2 sm:col-span-2">
							<Button
								type="button"
								variant={ruleDraft.addRemaining ? "default" : "outline"}
								size="sm"
								disabled={disabled}
								onClick={() =>
									setRuleDraft(
										(draft) =>
											draft && {
												...draft,
												addRemaining: !draft.addRemaining,
											},
									)
								}
								className={cn(
									"rounded-[10px] text-xs max-md:min-h-11",
									ruleDraft.addRemaining
										? "bg-panel-accent text-white min-[769px]:hover:bg-panel-accent-hover min-[769px]:hover:text-white"
										: "border-panel-border/80 bg-panel-elevated/35 text-panel-text-secondary min-[769px]:hover:bg-panel-elevated min-[769px]:hover:text-panel-text",
								)}
							>
								{ruleDraft.addRemaining
									? t("userDialog.nextPlanAddRemainingTraffic")
									: t("userDialog.autoRenewResetUsage")}
							</Button>
							<Button
								type="button"
								variant={ruleDraft.fireOnEither ? "default" : "outline"}
								size="sm"
								disabled={disabled}
								onClick={() =>
									setRuleDraft(
										(draft) =>
											draft && {
												...draft,
												fireOnEither: !draft.fireOnEither,
											},
									)
								}
								className={cn(
									"rounded-[10px] text-xs max-md:min-h-11",
									ruleDraft.fireOnEither
										? "bg-panel-accent text-white min-[769px]:hover:bg-panel-accent-hover min-[769px]:hover:text-white"
										: "border-panel-border/80 bg-panel-elevated/35 text-panel-text-secondary min-[769px]:hover:bg-panel-elevated min-[769px]:hover:text-panel-text",
								)}
							>
								{t("userDialog.nextPlanFireOnEither")}
							</Button>
						</div>
						<div className="flex justify-end gap-2 sm:col-span-2">
							<Button
								type="button"
								variant="outline"
								size="sm"
								onClick={() => setRuleDraft(null)}
								className="rounded-[10px] border-panel-border/80 bg-transparent text-panel-text-secondary min-[769px]:hover:bg-panel-elevated min-[769px]:hover:text-panel-text max-md:min-h-11"
							>
								{t("cancel")}
							</Button>
							<Button
								type="button"
								size="sm"
								disabled={disabled}
								onClick={onSaveRuleDraft}
								className="rounded-[10px] bg-panel-accent text-white min-[769px]:hover:bg-panel-accent-hover min-[769px]:hover:text-white max-md:min-h-11"
							>
								{ruleDraft.index !== null ? t("save") : t("add")}
							</Button>
						</div>
					</div>
				) : (
					<Button
						type="button"
						variant="outline"
						size="sm"
						disabled={disabled}
						onClick={() => onStartRuleDraft(null)}
						className="self-start rounded-[10px] border-panel-border/80 bg-panel-surface/70 text-panel-text-secondary min-[769px]:hover:bg-panel-elevated min-[769px]:hover:text-panel-text max-md:min-h-11"
					>
						<Plus aria-hidden="true" className="size-3.5" />
						{t("add")}
					</Button>
				)}
			</CollapsibleContent>
		</Collapsible>
	);
};
