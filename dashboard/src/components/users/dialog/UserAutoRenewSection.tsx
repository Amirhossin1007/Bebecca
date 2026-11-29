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
	const { t } = useTranslation();
	const dataUnit = "GB";
	const daysUnit = t("userDialog.days");

	return (
		<Collapsible
			open={open}
			onOpenChange={onOpenChange}
			className="flex flex-col gap-3 sm:col-span-2"
		>
			<CollapsibleTrigger className="flex items-center gap-2 text-sm font-medium text-panel-text">
				{t("autoRenew.title")}
				{rules.length > 0 ? (
					<Badge variant="secondary">{rules.length}</Badge>
				) : null}
				<ChevronDown
					className={cn(
						"size-4 transition-transform",
						open && "rotate-180",
					)}
				/>
			</CollapsibleTrigger>
			<CollapsibleContent className="flex flex-col gap-3">
				{rules.length === 0 && !ruleDraft ? (
					<p className="text-sm text-panel-text-muted">{t("autoRenew.empty")}</p>
				) : null}
				{rules.map((rule, idx) => {
					const dayText = deriveDaysFromSeconds(rule.expire);
					return (
						<div key={rule.id} className="flex flex-col gap-1">
							<div className="flex items-center justify-between gap-2 rounded-xl border border-panel-border bg-panel-elevated/40 px-3 py-2 text-sm">
								<span className="font-mono tabular-nums text-panel-text">
									{rule.dataLimit !== null && rule.dataLimit !== undefined
										? `${rule.dataLimit} ${dataUnit}`
										: t("userDialog.autoRenewUnlimited")}{" "}
									·{" "}
									{dayText !== null
										? `${dayText} ${daysUnit}`
										: t("userDialog.autoRenewUnlimited")}
								</span>
								<div className="flex items-center gap-0.5">
									<Button
										variant="ghost"
										size="icon-sm"
										aria-label={t("edit")}
										disabled={disabled}
										onClick={() => onStartRuleDraft(idx)}
										className="rounded-[10px] max-md:size-11"
									>
										<Pencil />
									</Button>
									<Button
										variant="ghost"
										size="icon-sm"
										aria-label={t("delete")}
										disabled={disabled}
										onClick={() => onDeleteRule(idx)}
										className="rounded-[10px] text-destructive max-md:size-11"
									>
										<Trash2 />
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

				{ruleDraft ? (
					<div className="grid grid-cols-1 gap-3 rounded-xl border border-panel-border bg-panel-elevated/30 p-3 sm:grid-cols-2">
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
									"rounded-[12px]",
									ruleDraft.addRemaining &&
										"bg-panel-accent text-white min-[769px]:hover:bg-panel-accent-hover",
								)}
							>
								{ruleDraft.addRemaining
									? t("userDialog.nextPlanAddRemainingTraffic")
									: t("userDialog.autoRenewResetUsage")}
							</Button>
							<Button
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
									"rounded-[12px]",
									ruleDraft.fireOnEither &&
										"bg-panel-accent text-white min-[769px]:hover:bg-panel-accent-hover",
								)}
							>
								{t("userDialog.nextPlanFireOnEither")}
							</Button>
						</div>
						<div className="flex justify-end gap-2 sm:col-span-2">
							<Button
								variant="outline"
								size="sm"
								onClick={() => setRuleDraft(null)}
								className="rounded-[12px] max-md:min-h-11"
							>
								{t("cancel")}
							</Button>
							<Button
								size="sm"
								disabled={disabled}
								onClick={onSaveRuleDraft}
								className="rounded-[12px] bg-panel-accent text-white min-[769px]:hover:bg-panel-accent-hover max-md:min-h-11"
							>
								{ruleDraft.index !== null ? t("save") : t("add")}
							</Button>
						</div>
					</div>
				) : (
					<Button
						variant="outline"
						size="sm"
						disabled={disabled}
						onClick={() => onStartRuleDraft(null)}
						className="self-start rounded-[12px] max-md:min-h-11"
					>
						<Plus />
						{t("add")}
					</Button>
				)}
			</CollapsibleContent>
		</Collapsible>
	);
};
