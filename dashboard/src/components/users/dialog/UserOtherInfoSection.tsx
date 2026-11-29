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
			className="flex flex-col gap-3 sm:col-span-2"
		>
			<CollapsibleTrigger className="flex min-h-9 max-md:min-h-11 cursor-pointer touch-manipulation items-center gap-2 rounded-[12px] px-1 text-start text-sm font-medium text-panel-text select-none focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-panel-accent">
				<span>{t("otherInfo.title")}</span>
				<ChevronDown
					aria-hidden="true"
					className={cn(
						"size-4 transition-transform duration-150 ease-[cubic-bezier(0.23,1,0.32,1)]",
						open && "rotate-180",
					)}
				/>
			</CollapsibleTrigger>
			<CollapsibleContent className="grid grid-cols-1 gap-3 sm:grid-cols-2">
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
					className="sm:col-span-2"
					error={errors.note?.message}
				>
					<Textarea {...form.register("note")} />
				</FormField>
				<FormField
					label={t("fields.telegramId")}
					error={errors.telegram_id?.message}
				>
					<Input dir="ltr" {...form.register("telegram_id")} />
				</FormField>
				<FormField
					label={t("fields.contactNumber")}
					error={errors.contact_number?.message}
				>
					<Input dir="ltr" {...form.register("contact_number")} />
				</FormField>
			</CollapsibleContent>
		</Collapsible>
	);
};
