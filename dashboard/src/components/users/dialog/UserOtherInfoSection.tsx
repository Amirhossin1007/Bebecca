import { GroupSelect } from "components/labels/GroupSelect";
import { TagsSelect } from "components/labels/TagsSelect";
import {
	Collapsible,
	CollapsibleContent,
	CollapsibleTrigger,
} from "components/ui/collapsible";
import { FormField } from "components/ui/form-field";
import { Input } from "components/ui/input";
import { Textarea } from "components/ui/textarea";
import { cn } from "lib/cn";
import { ChevronDown } from "lucide-react";
import type { FC } from "react";
import { Controller, type UseFormReturn } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { normalizeDigits } from "./userDialog.helpers";
import type { FormType } from "./userDialog.types";

type UserOtherInfoSectionProps = {
	open: boolean;
	onOpenChange: (open: boolean) => void;
	form: UseFormReturn<FormType>;
	knownUserTags: string[];
};

export const UserOtherInfoSection: FC<UserOtherInfoSectionProps> = ({
	open,
	onOpenChange,
	form,
	knownUserTags,
}) => {
	const { t } = useTranslation();
	const { errors } = form.formState;

	return (
		<Collapsible
			open={open}
			onOpenChange={onOpenChange}
			className="overflow-hidden rounded-[14px] border border-panel-border/80 bg-panel-elevated/25"
		>
			<CollapsibleTrigger className="flex min-h-10 w-full cursor-pointer touch-manipulation items-center justify-between gap-2 px-3.5 py-2 text-start text-[13px] font-medium text-panel-text transition-colors duration-150 select-none min-[769px]:hover:bg-panel-elevated/45 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-panel-accent max-md:min-h-11">
				<span>{t("otherInfo.title")}</span>
				<ChevronDown
					aria-hidden="true"
					className={cn(
						"size-4 shrink-0 text-panel-text-muted transition-transform duration-150 ease-[cubic-bezier(0.23,1,0.32,1)]",
						open && "rotate-180",
					)}
				/>
			</CollapsibleTrigger>
			<CollapsibleContent className="grid grid-cols-1 gap-3.5 border-t border-panel-border/60 px-3.5 py-3 sm:grid-cols-2">
				<FormField label={t("groups.group")}>
					<Controller
						control={form.control}
						name="group_id"
						render={({ field }) => (
							<GroupSelect
								type="user"
								value={field.value ?? null}
								onChange={field.onChange}
							/>
						)}
					/>
				</FormField>
				<FormField label={t("tags.title")}>
					<Controller
						control={form.control}
						name="tags"
						render={({ field }) => (
							<TagsSelect
								value={field.value ?? []}
								onChange={field.onChange}
								options={knownUserTags}
							/>
						)}
					/>
				</FormField>
				<FormField
					label={t("fields.note")}
					htmlFor="user-other-note"
					className="sm:col-span-2"
					error={errors.note?.message}
				>
					<Textarea
						id="user-other-note"
						className="bg-panel-surface/75 max-md:text-base"
						{...form.register("note")}
					/>
				</FormField>
				<FormField
					label={t("fields.telegramId")}
					htmlFor="user-other-telegram-id"
					error={errors.telegram_id?.message}
				>
					<Input
						id="user-other-telegram-id"
						dir="ltr"
						className="bg-panel-surface/75 rb-tabular tabular-nums max-md:min-h-11 max-md:text-base"
						{...form.register("telegram_id")}
					/>
				</FormField>
				<FormField
					label={t("fields.contactNumber")}
					htmlFor="user-other-contact-number"
					error={errors.contact_number?.message}
				>
					<Input
						id="user-other-contact-number"
						dir="ltr"
						className="bg-panel-surface/75 rb-tabular tabular-nums max-md:min-h-11 max-md:text-base"
						{...form.register("contact_number")}
					/>
				</FormField>
				<FormField
					label={t("bulkActions.create.autoDelete")}
					htmlFor="user-other-auto-delete"
					description={t("bulkActions.create.autoDeleteHelp")}
					className="sm:col-span-2"
					error={errors.auto_delete_in_days?.message}
				>
					<Controller
						control={form.control}
						name="auto_delete_in_days"
						render={({ field }) => (
							<Input
								id="user-other-auto-delete"
								type="text"
								inputMode="numeric"
								dir="ltr"
								placeholder="0"
								value={
									field.value === null || field.value === undefined
										? ""
										: String(field.value)
								}
								onChange={(event) => {
									const normalized = normalizeDigits(event.target.value).trim();
									if (!normalized) {
										field.onChange(null);
										return;
									}
									if (/^\d+$/.test(normalized)) {
										field.onChange(Number(normalized));
										return;
									}
									field.onChange(normalized as unknown as number);
								}}
								className="bg-panel-surface/75 rb-tabular tabular-nums max-md:min-h-11 max-md:text-base"
							/>
						)}
					/>
				</FormField>
			</CollapsibleContent>
		</Collapsible>
	);
};
