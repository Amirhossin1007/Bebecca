import { GroupSelect } from "components/labels/GroupSelect";
import { TagsSelect } from "components/labels/TagsSelect";
import { AppleEmojiText } from "components/common/AppleEmojiText";
import { Alert, AlertDescription } from "components/ui/alert";
import { Badge } from "components/ui/badge";
import { Button } from "components/ui/button";
import {
	Collapsible,
	CollapsibleContent,
	CollapsibleTrigger,
} from "components/ui/collapsible";
import { DataSizeField } from "components/ui/data-size-field";
import { DateTimeField } from "components/ui/date-time-field";
import { FormField } from "components/ui/form-field";
import { Input } from "components/ui/input";
import { Label } from "components/ui/label";
import { NumberField } from "components/ui/number-field";
import {
	Select,
	SelectContent,
	SelectItem,
	SelectItemText,
	SelectTrigger,
	SelectValue,
} from "components/ui/select";
import { Switch } from "components/ui/switch";
import { Textarea } from "components/ui/textarea";
import { UserStatusLabel } from "components/users/table/UserTableCells";
import { resetStrategy } from "constants/UserSettings";
import dayjs from "dayjs";
import { cn } from "lib/cn";
import {
	ChevronDown,
	Gauge,
	KeyRound,
	LoaderCircle,
	Pencil,
	Plus,
	RefreshCw,
	SlidersHorizontal,
	Sparkles,
	Trash2,
	UserRound,
} from "lucide-react";
import type { Dispatch, FC, ReactNode, SetStateAction } from "react";
import { Controller, type UseFormReturn, useWatch } from "react-hook-form";
import { useTranslation } from "react-i18next";
import type { ServiceSummary } from "types/Service";
import type { Status } from "types/User";
import { addQuickExpiry } from "utils/expiry";
import {
	formatLocalizedNumber,
	formatLocalizedShortDay,
	isPersianLanguage,
} from "utils/userFormatting";
import { UnitInput } from "./UnitInput";
import {
	deriveDaysFromSeconds,
	isDecimalDraft,
	normalizeDigits,
	ON_HOLD_QUICK_DAYS,
	parseDecimalInput,
} from "./userDialog.helpers";
import type { AutoRenewRule, FormType, RuleDraft } from "./userDialog.types";

type QuickExpiryOption = {
	label: string;
	amount: number;
	unit: "month" | "year";
};

type UserDetailsTabProps = {
	form: UseFormReturn<FormType>;
	isRTL: boolean;
	isEditing: boolean;
	disabled: boolean;
	serviceSelectionDisabled: boolean;
	statusNotice: string | null;
	isServiceManagedUser: boolean;
	editingServiceName?: string | null;
	userManagementLocked: boolean;
	showServiceSelector: boolean;
	servicesLoading: boolean;
	services: ServiceSummary[];
	selectedServiceId: number | null;
	selectedService: ServiceSummary | null;
	onSelectServiceId: (id: number) => void;
	usernameValue: string;
	randomUsernameLoading: boolean;
	onGenerateUsername: () => void;
	userStatus: Status;
	ipLimitEditable: boolean;
	speedLimitEditable: boolean;
	remainingDataInfo: string | null;
	dataLimitSet: boolean;
	isOnHold: boolean;
	expireHelperText: string | null;
	quickExpiryOptions: readonly QuickExpiryOption[];
	onToggleOnHold: () => void;
	canConfigurePeriodicUsageReset: boolean;
	hasExistingKey: boolean;
	canSetCustomKey: boolean;
	manualKeyEntryEnabled: boolean;
	autoRenewOpen: boolean;
	onAutoRenewOpenChange: (open: boolean) => void;
	autoRenewRules: AutoRenewRule[];
	ruleDraft: RuleDraft | null;
	setRuleDraft: Dispatch<SetStateAction<RuleDraft | null>>;
	onStartRuleDraft: (index: number | null) => void;
	onSaveRuleDraft: () => void;
	onDeleteRule: (index: number) => void;
	otherInfoOpen: boolean;
	onOtherInfoOpenChange: (open: boolean) => void;
	knownUserTags: string[];
	error: string | null;
};

const SectionHeading: FC<{
	icon: ReactNode;
	title: string;
}> = ({ icon, title }) => (
	<div className="flex items-center gap-2 text-xs font-semibold text-panel-text-secondary">
		<span
			aria-hidden="true"
			className="flex size-6 shrink-0 items-center justify-center rounded-[8px] bg-panel-accent/10 text-panel-accent [&>svg]:size-3.5"
		>
			{icon}
		</span>
		<span>{title}</span>
	</div>
);

export const UserDetailsTab: FC<UserDetailsTabProps> = ({
	form,
	isRTL,
	isEditing,
	disabled,
	serviceSelectionDisabled,
	statusNotice,
	isServiceManagedUser,
	editingServiceName,
	userManagementLocked,
	showServiceSelector,
	servicesLoading,
	services,
	selectedServiceId,
	onSelectServiceId,
	usernameValue,
	randomUsernameLoading,
	onGenerateUsername,
	userStatus,
	ipLimitEditable,
	speedLimitEditable,
	remainingDataInfo,
	dataLimitSet,
	isOnHold,
	expireHelperText,
	quickExpiryOptions,
	onToggleOnHold,
	canConfigurePeriodicUsageReset,
	hasExistingKey,
	canSetCustomKey,
	manualKeyEntryEnabled,
	autoRenewOpen,
	onAutoRenewOpenChange,
	autoRenewRules,
	ruleDraft,
	setRuleDraft,
	onStartRuleDraft,
	onSaveRuleDraft,
	onDeleteRule,
	otherInfoOpen,
	onOtherInfoOpenChange,
	knownUserTags,
	error,
}) => {
	const { t, i18n } = useTranslation();
	const lang = i18n.resolvedLanguage || i18n.language || "en";
	const isFa = isPersianLanguage(lang);
	const { errors } = form.formState;
	const hasServices = services.length > 0;
	const daysUnit = t("userDialog.days");
	const countNumClass = isFa
		? "[font-variant-numeric:normal] [font-feature-settings:normal]"
		: "rb-tabular tabular-nums";

	const [groupId, tagsValue, autoDeleteDays, telegramId, contactNumber, note] =
		useWatch({
			control: form.control,
			name: [
				"group_id",
				"tags",
				"auto_delete_in_days",
				"telegram_id",
				"contact_number",
				"note",
			],
		});

	const advancedSummaryCount =
		(groupId ? 1 : 0) +
		(Array.isArray(tagsValue) && tagsValue.length > 0 ? 1 : 0) +
		(autoDeleteDays && autoDeleteDays > 0 ? 1 : 0) +
		(autoRenewRules.length > 0 ? 1 : 0) +
		(telegramId?.trim() ? 1 : 0) +
		(contactNumber?.trim() ? 1 : 0) +
		(note?.trim() ? 1 : 0);

	const advancedExpanded = otherInfoOpen || autoRenewOpen;
	const setAdvancedExpanded = (open: boolean) => {
		onOtherInfoOpenChange(open);
		onAutoRenewOpenChange(open);
	};

	const summaryChips: string[] = [];
	if (groupId) summaryChips.push(t("groups.group"));
	if (Array.isArray(tagsValue) && tagsValue.length > 0) {
		summaryChips.push(
			`${t("tags.title")}: ${formatLocalizedNumber(tagsValue.length, lang, { useGrouping: false })}`,
		);
	}
	if (autoDeleteDays && autoDeleteDays > 0) {
		summaryChips.push(t("bulkActions.create.autoDelete"));
	}
	if (autoRenewRules.length > 0) {
		summaryChips.push(
			`${t("autoRenew.title")}: ${formatLocalizedNumber(autoRenewRules.length, lang, { useGrouping: false })}`,
		);
	}
	if (telegramId?.trim()) summaryChips.push(t("fields.telegramId"));
	if (contactNumber?.trim()) summaryChips.push(t("fields.contactNumber"));
	if (note?.trim()) summaryChips.push(t("fields.note"));

	return (
		<div className="flex flex-col gap-5">
			{statusNotice ? (
				<Alert>
					<AlertDescription>{statusNotice}</AlertDescription>
				</Alert>
			) : null}
			{isEditing && isServiceManagedUser && editingServiceName ? (
				<Alert>
					<AlertDescription>
						<AppleEmojiText>
							{t("userDialog.serviceManagedNotice", {
								service: editingServiceName,
							})}
						</AppleEmojiText>
					</AlertDescription>
				</Alert>
			) : null}
			{userManagementLocked ? (
				<Alert variant="destructive">
					<AlertDescription>
						{t("userDialog.managementLocked")}
					</AlertDescription>
				</Alert>
			) : null}
			{showServiceSelector && !servicesLoading && !hasServices ? (
				<Alert variant="destructive">
					<AlertDescription>
						{t("userDialog.noServicesAvailable")}
					</AlertDescription>
				</Alert>
			) : null}

			<section className="flex flex-col gap-3.5">
				<SectionHeading
					icon={<UserRound />}
					title={t("userDialog.sectionBasic")}
				/>

				<div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
					{showServiceSelector ? (
						<FormField
							label={t("userDialog.selectServiceLabel")}
							htmlFor="user-service"
							className="sm:col-span-2"
						>
							<Select
								dir={isRTL ? "rtl" : "ltr"}
								value={selectedServiceId ? String(selectedServiceId) : ""}
								onValueChange={(value) => onSelectServiceId(Number(value))}
								disabled={serviceSelectionDisabled || servicesLoading}
							>
								<SelectTrigger
									id="user-service"
									aria-label={t("userDialog.selectServiceLabel")}
									className="h-9 bg-panel-elevated/30 max-md:min-h-11 max-md:text-base"
								>
									<SelectValue placeholder={t("userDialog.selectService")} />
								</SelectTrigger>
								<SelectContent>
									{services.map((service) => {
										const isBroken =
											service.broken === true || service.has_hosts === false;
										return (
											<SelectItem
												key={service.id}
												value={String(service.id)}
												disabled={isBroken}
											>
												<SelectItemText>{service.name}</SelectItemText>
											</SelectItem>
										);
									})}
								</SelectContent>
							</Select>
						</FormField>
					) : null}

					<FormField
						label={t("username")}
						htmlFor="user-username"
						error={errors.username?.message}
						className={cn(!isEditing && "sm:col-span-2")}
					>
						<div className="flex items-center gap-1.5">
							<Input
								id="user-username"
								dir="ltr"
								disabled={disabled || isEditing}
								aria-invalid={!!errors.username || undefined}
								className="h-9 min-w-0 flex-1 bg-panel-elevated/30 text-left max-md:min-h-11 max-md:text-base"
								{...form.register("username")}
							/>
							{!isEditing ? (
								<Button
									type="button"
									variant="outline"
									size="icon"
									aria-label={t("userDialog.generateUsername")}
									title={t("userDialog.generateUsername")}
									disabled={disabled || randomUsernameLoading}
									onClick={onGenerateUsername}
									className="size-9 shrink-0 rounded-[11px] border-panel-border/85 bg-panel-elevated/25 text-panel-text-secondary min-[769px]:hover:bg-panel-elevated min-[769px]:hover:text-panel-text max-md:size-11"
								>
									{randomUsernameLoading ? (
										<LoaderCircle
											aria-hidden="true"
											className="size-4 animate-spin"
										/>
									) : (
										<Sparkles aria-hidden="true" className="size-4" />
									)}
								</Button>
							) : null}
						</div>
						{!isEditing ? (
							<p className="mt-1 flex justify-end text-[11px] leading-none text-panel-text-muted">
								<span
									dir={isFa ? "rtl" : "ltr"}
									className={cn("[unicode-bidi:isolate]", countNumClass)}
								>
									{isFa
										? `${formatLocalizedNumber(usernameValue?.length ?? 0, lang, { useGrouping: false })} از ۳۲`
										: `${usernameValue?.length ?? 0}/32`}
								</span>
							</p>
						) : null}
					</FormField>

					{isEditing ? (
						<FormField label={t("status")}>
							<div className="flex h-9 items-center justify-between rounded-[11px] border border-panel-border/85 bg-panel-elevated/30 px-3 max-md:min-h-11">
								<UserStatusLabel status={userStatus} />
								<Controller
									name="status"
									control={form.control}
									render={({ field }) => (
										<Switch
											aria-label={t("status")}
											checked={field.value === "active"}
											disabled={disabled}
											onCheckedChange={(checked) =>
												field.onChange(checked ? "active" : "disabled")
											}
										/>
									)}
								/>
							</div>
						</FormField>
					) : null}

					{hasExistingKey && canSetCustomKey ? (
						<div className="flex flex-col gap-2 sm:col-span-2">
							<Controller
								name="manual_key_entry"
								control={form.control}
								render={({ field }) => (
									<label className="flex min-h-9 cursor-pointer items-center justify-between gap-3 rounded-[11px] border border-panel-border/75 bg-panel-elevated/20 px-3 py-2 text-[13px] font-medium text-panel-text select-none max-md:min-h-11">
										<span className="flex items-center gap-2">
											<KeyRound
												aria-hidden="true"
												className="size-3.5 text-panel-text-muted"
											/>
											<span>{t("userDialog.allowManualKeyEntry")}</span>
										</span>
										<Switch
											checked={field.value}
											disabled={disabled}
											onCheckedChange={(checked) => field.onChange(checked)}
										/>
									</label>
								)}
							/>
							{manualKeyEntryEnabled ? (
								<Controller
									name="credential_key"
									control={form.control}
									render={({ field }) => (
										<FormField
											label={t("userDialog.credentialKeyLabel")}
											error={errors.credential_key?.message}
										>
											<Input
												placeholder="35e4e39c7d5c4f4b8b71558e4f37ff53"
												maxLength={32}
												dir="ltr"
												className="h-9 bg-panel-elevated/30 font-mono rb-tabular tabular-nums max-md:min-h-11 max-md:text-base"
												value={field.value ?? ""}
												disabled={disabled}
												onChange={(event) => field.onChange(event.target.value)}
											/>
										</FormField>
									)}
								/>
							) : null}
						</div>
					) : null}
				</div>
			</section>

			<section className="flex flex-col gap-3.5 border-t border-panel-border pt-5">
				<SectionHeading icon={<Gauge />} title={t("userDialog.sectionQuota")} />

				<div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
					<Controller
						control={form.control}
						name="data_limit"
						render={({ field }) => (
							<FormField
								label={t("userDialog.dataLimit")}
								htmlFor="user-data-limit"
								className={cn(!dataLimitSet && "sm:col-span-2")}
								description={
									remainingDataInfo ? (
										<span className="inline-flex items-center gap-1">
											<span>{t("userDialog.remainingDataLabel")}:</span>
											<span
												dir="ltr"
												className="inline-block rb-tabular tabular-nums [unicode-bidi:isolate]"
											>
												{remainingDataInfo}
											</span>
										</span>
									) : undefined
								}
								error={errors.data_limit?.message}
							>
								<DataSizeField
									id="user-data-limit"
									valueGb={field.value ? String(field.value) : ""}
									onChangeGb={(raw) => field.onChange(raw)}
									disabled={disabled}
									invalid={!!errors.data_limit}
								/>
							</FormField>
						)}
					/>

					{dataLimitSet ? (
						<Controller
							control={form.control}
							name="data_limit_reset_strategy"
							render={({ field }) => (
								<FormField
									label={t("userDialog.periodicUsageReset")}
									htmlFor="user-reset"
								>
									<Select
										dir={isRTL ? "rtl" : "ltr"}
										value={field.value}
										onValueChange={field.onChange}
										disabled={disabled || !canConfigurePeriodicUsageReset}
									>
										<SelectTrigger
											id="user-reset"
											className="h-9 bg-panel-elevated/30 max-md:min-h-11 max-md:text-base"
										>
											<SelectValue />
										</SelectTrigger>
										<SelectContent>
											{resetStrategy.map((strategy) => (
												<SelectItem key={strategy.value} value={strategy.value}>
													<SelectItemText>
														{t(`userDialog.resetStrategy${strategy.title}`)}
													</SelectItemText>
												</SelectItem>
											))}
										</SelectContent>
									</Select>
								</FormField>
							)}
						/>
					) : null}

					<div className="flex min-w-0 flex-col gap-2 sm:col-span-2">
						<div className="flex items-center justify-between gap-2">
							<Label htmlFor="user-expire">
								{isOnHold ? t("expires.days") : t("userDialog.expiryDate")}
							</Label>
							<label className="inline-flex cursor-pointer items-center gap-2 text-xs font-medium text-panel-text-secondary select-none">
								<span>{t("onHold.button")}</span>
								<Switch
									aria-label={t("onHold.button")}
									checked={isOnHold}
									disabled={disabled}
									onCheckedChange={onToggleOnHold}
								/>
							</label>
						</div>

						{isOnHold ? (
							<Controller
								control={form.control}
								name="on_hold_expire_duration"
								render={({ field }) => (
									<div className="flex flex-col gap-2">
										<UnitInput
											value={field.value ? String(field.value) : ""}
											unit={daysUnit}
											integer
											disabled={disabled}
											invalid={!!errors.on_hold_expire_duration}
											onChange={(raw) => {
												form.setValue("expire", null);
												if (!raw) {
													field.onChange(null);
													return;
												}
												if (!isDecimalDraft(raw)) return;
												const parsed = parseDecimalInput(raw);
												if (
													parsed === null ||
													Number.isNaN(parsed) ||
													parsed < 0
												)
													return;
												field.onChange(Math.round(parsed));
											}}
										/>
										<div className="grid grid-cols-3 gap-1.5 sm:grid-cols-6">
											{ON_HOLD_QUICK_DAYS.map((days) => {
												const active = field.value === days;
												return (
													<Button
														type="button"
														key={days}
														variant="outline"
														size="sm"
														disabled={disabled}
														onClick={() => {
															form.setValue("expire", null);
															form.setValue("on_hold_expire_duration", days, {
																shouldDirty: true,
																shouldValidate: true,
															});
														}}
														className={cn(
															"h-8 w-full rounded-[9px] px-0 text-xs font-medium max-md:min-h-11",
															countNumClass,
															active
																? "border-panel-accent/60 bg-panel-accent/12 text-panel-accent"
																: "border-panel-border/80 bg-transparent text-panel-text-secondary min-[769px]:hover:bg-panel-elevated min-[769px]:hover:text-panel-text",
														)}
													>
														<span
															dir={isFa ? "rtl" : "ltr"}
															className="inline-block [unicode-bidi:isolate]"
														>
															{formatLocalizedShortDay(days, lang)}
														</span>
													</Button>
												);
											})}
										</div>
									</div>
								)}
							/>
						) : (
							<Controller
								name="expire"
								control={form.control}
								render={({ field }) => {
									const selectedDate = field.value
										? dayjs.unix(field.value).toDate()
										: null;
									const handleDateChange = (next: Date | null) => {
										form.setValue("on_hold_expire_duration", null, {
											shouldDirty: false,
										});
										field.onChange(next ? dayjs(next).utc().unix() : null);
									};
									const quickActions = quickExpiryOptions.map((option) => ({
										label: option.label,
										onClick: () =>
											handleDateChange(
												addQuickExpiry(
													selectedDate,
													option.amount,
													option.unit,
												),
											),
									}));
									return (
										<div className="flex flex-col gap-2">
											<DateTimeField
												id="user-expire"
												value={selectedDate}
												onChange={handleDateChange}
												placeholder={t("dateTimePicker.selectDate")}
												disabled={disabled}
												minDate={new Date()}
												quickSelects={quickActions}
											/>
											<div className="grid grid-cols-2 gap-1.5 sm:grid-cols-4">
												{quickActions.map((option) => (
													<Button
														key={option.label}
														type="button"
														variant="outline"
														size="sm"
														disabled={disabled}
														onClick={option.onClick}
														className={cn(
															"h-8 w-full rounded-[9px] border-panel-border/80 bg-panel-elevated/20 px-2 text-xs font-medium text-panel-text-secondary min-[769px]:hover:border-panel-border-strong min-[769px]:hover:bg-panel-elevated min-[769px]:hover:text-panel-text max-md:min-h-11",
															countNumClass,
														)}
													>
														{option.label}
													</Button>
												))}
											</div>
											{expireHelperText ? (
												<p className="text-xs text-panel-text-muted">
													{expireHelperText}
												</p>
											) : null}
											{errors.expire?.message ? (
												<p
													role="alert"
													className="text-xs text-red-700 dark:text-red-400"
												>
													{errors.expire.message}
												</p>
											) : null}
										</div>
									);
								}}
							/>
						)}
						{isOnHold && errors.on_hold_expire_duration?.message ? (
							<p
								role="alert"
								className="text-xs text-red-700 dark:text-red-400"
							>
								{errors.on_hold_expire_duration.message}
							</p>
						) : null}
					</div>

					{ipLimitEditable ? (
						<Controller
							control={form.control}
							name="ip_limit"
							rules={{
								validate: (value) => {
									if (value === null || value === undefined) return true;
									if (typeof value !== "number" || Number.isNaN(value))
										return t("userDialog.ipLimitValidation");
									return value >= 0 ? true : t("userDialog.ipLimitValidation");
								},
							}}
							render={({ field }) => (
								<FormField
									label={t("userDialog.ipLimitLabel")}
									htmlFor="user-ip-limit"
									className={cn(!speedLimitEditable && "sm:col-span-2")}
									error={errors.ip_limit?.message}
								>
									<NumberField
										id="user-ip-limit"
										inputMode="numeric"
										placeholder={t("userDialog.remainingDataUnlimited")}
										value={
											typeof field.value === "number" && field.value > 0
												? String(field.value)
												: ""
										}
										disabled={disabled}
										invalid={!!errors.ip_limit}
										onChange={(raw) => {
											const trimmed = raw.trim();
											if (!trimmed || trimmed === "-") {
												field.onChange(null);
												return;
											}
											const parsed = parseDecimalInput(trimmed);
											if (parsed === null || Number.isNaN(parsed)) return;
											field.onChange(parsed < 0 ? 0 : Math.floor(parsed));
										}}
									/>
								</FormField>
							)}
						/>
					) : null}

					{speedLimitEditable ? (
						<Controller
							control={form.control}
							name="speed_limit"
							render={({ field }) => (
								<FormField
									label={t("userDialog.speedLimitLabel")}
									className={cn(!ipLimitEditable && "sm:col-span-2")}
									error={errors.speed_limit?.message}
								>
									<UnitInput
										value={
											typeof field.value === "number" && field.value > 0
												? String(field.value)
												: ""
										}
										onChange={(raw) => {
											const parsed = parseDecimalInput(raw);
											field.onChange(
												parsed !== null && Number.isFinite(parsed) && parsed > 0
													? Math.round(parsed * 100) / 100
													: null,
											);
										}}
										unit="Mbps"
										disabled={disabled}
										invalid={!!errors.speed_limit}
									/>
								</FormField>
							)}
						/>
					) : null}
				</div>
			</section>

			<section className="border-t border-panel-border pt-4">
				<Collapsible
					open={advancedExpanded}
					onOpenChange={setAdvancedExpanded}
					className="flex flex-col gap-3"
				>
					<CollapsibleTrigger className="flex min-h-10 w-full cursor-pointer touch-manipulation items-center justify-between gap-2 rounded-[12px] px-1 py-1 text-start transition-colors duration-150 select-none min-[769px]:hover:bg-panel-elevated/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-panel-accent max-md:min-h-11">
						<div className="flex min-w-0 flex-1 flex-wrap items-center gap-2">
							<SectionHeading
								icon={<SlidersHorizontal />}
								title={t("userDialog.sectionAdvanced")}
							/>
							{!advancedExpanded && advancedSummaryCount > 0 ? (
								<div className="flex flex-wrap items-center gap-1">
									{summaryChips.slice(0, 3).map((chip) => (
										<Badge
											key={chip}
											variant="secondary"
											className={cn(
												"h-5 rounded-full px-2 text-[10px] font-medium text-panel-text-secondary",
												countNumClass,
											)}
										>
											{chip}
										</Badge>
									))}
									{summaryChips.length > 3 ? (
										<Badge
											variant="secondary"
											className={cn(
												"h-5 rounded-full px-1.5 text-[10px] font-medium text-panel-text-muted",
												countNumClass,
											)}
										>
											+
											{formatLocalizedNumber(summaryChips.length - 3, lang, {
												useGrouping: false,
											})}
										</Badge>
									) : null}
								</div>
							) : null}
						</div>
						<ChevronDown
							aria-hidden="true"
							className={cn(
								"size-4 shrink-0 text-panel-text-muted transition-transform duration-150 ease-[cubic-bezier(0.23,1,0.32,1)]",
								advancedExpanded && "rotate-180",
							)}
						/>
					</CollapsibleTrigger>

					<CollapsibleContent className="flex flex-col gap-4 pt-1">
						<div className="grid grid-cols-1 gap-3.5 sm:grid-cols-2">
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
								label={t("bulkActions.create.autoDelete")}
								htmlFor="user-other-auto-delete"
								className="sm:col-span-2"
								error={errors.auto_delete_in_days?.message}
							>
								<Controller
									control={form.control}
									name="auto_delete_in_days"
									render={({ field }) => (
										<UnitInput
											value={
												field.value === null || field.value === undefined
													? ""
													: String(field.value)
											}
											unit={daysUnit}
											integer
											disabled={disabled}
											invalid={!!errors.auto_delete_in_days}
											onChange={(raw) => {
												const normalized = normalizeDigits(raw).trim();
												if (!normalized) {
													field.onChange(null);
													return;
												}
												if (/^\d+$/.test(normalized)) {
													field.onChange(Number(normalized));
												}
											}}
										/>
									)}
								/>
							</FormField>
						</div>

						<div className="flex flex-col gap-2.5 border-t border-panel-border/60 pt-3.5">
							<div className="flex items-center justify-between gap-2">
								<span className="flex items-center gap-1.5 text-xs font-semibold text-panel-text-secondary">
									<RefreshCw aria-hidden="true" className="size-3.5" />
									<span>{t("autoRenew.title")}</span>
									{autoRenewRules.length > 0 ? (
										<Badge
											variant="secondary"
											className={cn(
												"h-5 rounded-full px-1.5 text-[10px]",
												countNumClass,
											)}
										>
											{formatLocalizedNumber(autoRenewRules.length, lang, {
												useGrouping: false,
											})}
										</Badge>
									) : null}
								</span>
								{!ruleDraft ? (
									<Button
										type="button"
										variant="outline"
										size="xs"
										disabled={disabled}
										onClick={() => onStartRuleDraft(null)}
										className="h-7 gap-1 rounded-[9px] border-panel-border/80 bg-transparent px-2.5 text-xs text-panel-text-secondary max-md:min-h-10"
									>
										<Plus aria-hidden="true" className="size-3" />
										<span>{t("add")}</span>
									</Button>
								) : null}
							</div>

							{autoRenewRules.length > 0 ? (
								<div className="divide-y divide-panel-border/65 border-y border-panel-border/65">
									{autoRenewRules.map((rule, idx) => {
										const dayText = deriveDaysFromSeconds(rule.expire);
										return (
											<div
												key={rule.id}
												className="flex items-center justify-between gap-2 py-2 text-[13px]"
											>
												<span className="min-w-0 truncate text-start font-medium text-panel-text">
													{rule.dataLimit !== null &&
													rule.dataLimit !== undefined ? (
														<span
															dir="ltr"
															className="inline-block rb-tabular tabular-nums [unicode-bidi:isolate]"
														>
															{rule.dataLimit} GB
														</span>
													) : (
														t("userDialog.autoRenewUnlimited")
													)}{" "}
													·{" "}
													{dayText !== null ? (
														<span className={countNumClass}>
															{formatLocalizedNumber(dayText, lang, {
																useGrouping: false,
															})}{" "}
															{daysUnit}
														</span>
													) : (
														t("userDialog.autoRenewUnlimited")
													)}
												</span>
												<div className="flex shrink-0 items-center gap-0.5">
													<Button
														type="button"
														variant="ghost"
														size="icon-sm"
														aria-label={t("edit")}
														disabled={disabled}
														onClick={() => onStartRuleDraft(idx)}
														className="size-7 rounded-[8px] text-panel-text-secondary max-md:size-11"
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
														className="size-7 rounded-[8px] text-red-600 dark:text-red-400 max-md:size-11"
													>
														<Trash2 aria-hidden="true" className="size-3.5" />
													</Button>
												</div>
											</div>
										);
									})}
								</div>
							) : null}

							{ruleDraft ? (
								<div className="grid grid-cols-1 gap-3 border-t border-panel-border/60 pt-3 sm:grid-cols-2">
									<FormField label={t("userDialog.autoRenewDataLimit")}>
										<UnitInput
											value={ruleDraft.data}
											unit="GB"
											disabled={disabled}
											onChange={(raw) => {
												if (raw === "" || isDecimalDraft(raw)) {
													setRuleDraft(
														(draft) => draft && { ...draft, data: raw },
													);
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
													setRuleDraft(
														(draft) => draft && { ...draft, days: raw },
													);
												}
											}}
										/>
									</FormField>
									<div className="flex flex-wrap gap-1.5 sm:col-span-2">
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
												"h-8 rounded-[9px] text-xs max-md:min-h-11",
												ruleDraft.addRemaining
													? "bg-panel-accent text-white min-[769px]:hover:bg-panel-accent-hover min-[769px]:hover:text-white"
													: "border-panel-border/80 bg-transparent text-panel-text-secondary",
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
												"h-8 rounded-[9px] text-xs max-md:min-h-11",
												ruleDraft.fireOnEither
													? "bg-panel-accent text-white min-[769px]:hover:bg-panel-accent-hover min-[769px]:hover:text-white"
													: "border-panel-border/80 bg-transparent text-panel-text-secondary",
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
											className="h-8 rounded-[9px] border-panel-border/80 bg-transparent text-xs text-panel-text-secondary max-md:min-h-11"
										>
											{t("cancel")}
										</Button>
										<Button
											type="button"
											size="sm"
											disabled={disabled}
											onClick={onSaveRuleDraft}
											className="h-8 rounded-[9px] bg-panel-accent text-xs text-white min-[769px]:hover:bg-panel-accent-hover min-[769px]:hover:text-white max-md:min-h-11"
										>
											{ruleDraft.index !== null ? t("save") : t("add")}
										</Button>
									</div>
								</div>
							) : null}
						</div>

						<div className="grid grid-cols-1 gap-3.5 border-t border-panel-border/60 pt-3.5 sm:grid-cols-2">
							<FormField
								label={t("fields.telegramId")}
								htmlFor="user-other-telegram-id"
								error={errors.telegram_id?.message}
							>
								<Input
									id="user-other-telegram-id"
									dir="ltr"
									className="h-9 bg-panel-elevated/30 rb-tabular tabular-nums max-md:min-h-11 max-md:text-base"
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
									className="h-9 bg-panel-elevated/30 rb-tabular tabular-nums max-md:min-h-11 max-md:text-base"
									{...form.register("contact_number")}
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
									rows={2}
									className="bg-panel-elevated/30 max-md:text-base"
									{...form.register("note")}
								/>
							</FormField>
						</div>
					</CollapsibleContent>
				</Collapsible>
			</section>

			{error ? (
				<Alert variant="destructive">
					<AlertDescription>{error}</AlertDescription>
				</Alert>
			) : null}
		</div>
	);
};
