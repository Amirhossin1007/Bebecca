import { AppleEmojiText } from "components/common/AppleEmojiText";
import { Alert, AlertDescription } from "components/ui/alert";
import { Button } from "components/ui/button";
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
import { UserStatusLabel } from "components/users/table/UserTableCells";
import { resetStrategy } from "constants/UserSettings";
import dayjs from "dayjs";
import { cn } from "lib/cn";
import { LoaderCircle, Sparkles } from "lucide-react";
import type { Dispatch, FC, SetStateAction } from "react";
import { Controller, type UseFormReturn } from "react-hook-form";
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
import { UserAutoRenewSection } from "./UserAutoRenewSection";
import { UserOtherInfoSection } from "./UserOtherInfoSection";
import {
	isDecimalDraft,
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
	selectedService,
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
	const speedUnit = "Mbps";
	const daysUnit = t("userDialog.days");
	const hasNotices = Boolean(
		statusNotice ||
			(isEditing && isServiceManagedUser) ||
			userManagementLocked ||
			(showServiceSelector && !servicesLoading && !hasServices),
	);

	return (
		<div className="flex flex-col gap-3.5">
			{hasNotices ? (
				<div className="flex flex-col gap-2">
					{statusNotice ? (
						<Alert>
							<AlertDescription>{statusNotice}</AlertDescription>
						</Alert>
					) : null}
					{isEditing && isServiceManagedUser ? (
						<Alert>
							<AlertDescription>
								<span>
									<AppleEmojiText>
										{t("userDialog.serviceManagedNotice", {
											service: editingServiceName ?? "",
										})}
									</AppleEmojiText>
								</span>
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
								{`${t("userDialog.noServicesAvailable")} ${t("userDialog.createServiceToManage")}`}
							</AlertDescription>
						</Alert>
					) : null}
				</div>
			) : null}

			<div className="grid grid-cols-1 gap-4 rounded-[16px] border border-panel-border/65 bg-panel-elevated/15 p-3.5 sm:grid-cols-2 sm:p-4">
				<FormField
					label={t("username")}
					htmlFor="user-username"
					error={errors.username?.message}
					className={cn(!isEditing && !showServiceSelector && "sm:col-span-2")}
				>
					<div className="flex flex-col gap-1">
						<div className="flex items-center gap-1.5">
							<Input
								id="user-username"
								dir="ltr"
								disabled={disabled || isEditing}
								aria-invalid={!!errors.username || undefined}
								className="min-w-0 flex-1 bg-panel-surface text-left max-md:min-h-11 max-md:text-base"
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
									className="size-9 shrink-0 rounded-[12px] border-panel-border/85 bg-panel-elevated/45 text-panel-text-secondary min-[769px]:hover:border-panel-border-strong min-[769px]:hover:bg-panel-elevated min-[769px]:hover:text-panel-text max-md:size-11"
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
							<p className="flex justify-end text-[11px] leading-none text-panel-text-muted">
								<span
									dir={isFa ? "rtl" : "ltr"}
									className={cn(
										"[unicode-bidi:isolate]",
										isFa
											? "[font-variant-numeric:normal] [font-feature-settings:normal]"
											: "rb-tabular tabular-nums",
									)}
								>
									{isFa
										? `${formatLocalizedNumber(usernameValue?.length ?? 0, lang, { useGrouping: false })} از ۳۲`
										: `${usernameValue?.length ?? 0}/32`}
								</span>
							</p>
						) : null}
					</div>
				</FormField>

				{isEditing ? (
					<FormField label={t("status")}>
						<div className="flex h-9 items-center justify-between rounded-[12px] border border-panel-border/85 bg-panel-elevated/35 px-3 max-md:min-h-11">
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

				{showServiceSelector ? (
					<FormField
						label={t("userDialog.selectServiceLabel")}
						htmlFor="user-service"
						className={cn(isEditing && "sm:col-span-2")}
						description={
							selectedService ? (
								<span className="flex flex-col gap-0.5">
									{selectedService.description ? (
										<span>{selectedService.description}</span>
									) : null}
									<span>
										{t("userDialog.serviceSummary", {
											hosts: selectedService.host_count,
											users: selectedService.user_count,
										})}
									</span>
								</span>
							) : undefined
						}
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
								className="bg-panel-elevated/35 max-md:min-h-11 max-md:text-base"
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
											{service.description ? (
												<span className="line-clamp-2 text-xs text-panel-text-muted">
													{service.description}
												</span>
											) : null}
											<span className="text-xs text-panel-text-muted">
												{t("userDialog.serviceSummary", {
													hosts: service.host_count,
													users: service.user_count,
												})}
												{isBroken ? ` · ${t("userDialog.brokenService")}` : ""}
											</span>
										</SelectItem>
									);
								})}
							</SelectContent>
						</Select>
					</FormField>
				) : null}
				{hasExistingKey && canSetCustomKey ? (
					<div className="flex flex-col gap-2.5 border-t border-panel-border/55 pt-3 sm:col-span-2">
						<Controller
							name="manual_key_entry"
							control={form.control}
							render={({ field }) => (
								<label className="flex min-h-8 cursor-pointer touch-manipulation items-center justify-between gap-3 text-[13px] font-medium text-panel-text select-none max-md:min-h-11">
									<span>{t("userDialog.allowManualKeyEntry")}</span>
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
										description={t("userDialog.manualKeyHelper")}
										error={errors.credential_key?.message}
									>
										<Input
											placeholder="35e4e39c7d5c4f4b8b71558e4f37ff53"
											maxLength={32}
											dir="ltr"
											className="bg-panel-surface rb-tabular tabular-nums max-md:min-h-11 max-md:text-base"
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

			<div className="grid grid-cols-1 gap-4 rounded-[16px] border border-panel-border/65 bg-panel-elevated/15 p-3.5 sm:grid-cols-2 sm:p-4">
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
										className="bg-panel-elevated/35 max-md:min-h-11 max-md:text-base"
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
					<Label htmlFor="user-expire">
						{isOnHold ? t("expires.days") : t("userDialog.expiryDate")}
					</Label>
					<div className="flex items-start gap-2">
						<div className="min-w-0 flex-1">
							{isOnHold ? (
								<Controller
									control={form.control}
									name="on_hold_expire_duration"
									render={({ field }) => (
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
										return (
											<>
												<DateTimeField
													id="user-expire"
													value={selectedDate}
													onChange={handleDateChange}
													placeholder={t("dateTimePicker.selectDate")}
													disabled={disabled}
													minDate={new Date()}
													quickSelects={quickExpiryOptions.map((option) => ({
														label: option.label,
														onClick: () =>
															handleDateChange(
																addQuickExpiry(
																	selectedDate,
																	option.amount,
																	option.unit,
																),
															),
													}))}
												/>
												{expireHelperText ? (
													<p className="mt-1 text-xs text-panel-text-muted">
														{expireHelperText}
													</p>
												) : null}
												{errors.expire?.message ? (
													<p
														role="alert"
														className="mt-1 text-xs text-red-700 dark:text-red-400"
													>
														{errors.expire.message}
													</p>
												) : null}
											</>
										);
									}}
								/>
							)}
						</div>
						<Button
							type="button"
							variant={isOnHold ? "default" : "outline"}
							disabled={disabled}
							onClick={onToggleOnHold}
							className={cn(
								"h-9 shrink-0 rounded-[12px] px-3.5 text-xs font-semibold max-md:min-h-11",
								isOnHold
									? "bg-panel-accent text-white min-[769px]:hover:bg-panel-accent-hover min-[769px]:hover:text-white"
									: "border-panel-border/85 bg-panel-elevated/45 text-panel-text-secondary min-[769px]:hover:border-panel-border-strong min-[769px]:hover:bg-panel-elevated min-[769px]:hover:text-panel-text",
							)}
						>
							{t("onHold.button")}
						</Button>
					</div>
					{isOnHold ? (
						<Controller
							control={form.control}
							name="on_hold_expire_duration"
							render={({ field }) => (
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
													"h-8 w-full rounded-[10px] px-0 text-xs font-medium max-md:min-h-11",
													isFa
														? "[font-variant-numeric:normal] [font-feature-settings:normal]"
														: "rb-tabular tabular-nums",
													active
														? "border-panel-accent/55 bg-panel-accent/12 text-panel-accent min-[769px]:hover:bg-panel-accent/18 min-[769px]:hover:text-panel-accent"
														: "border-panel-border/80 bg-panel-surface text-panel-text-secondary min-[769px]:hover:bg-panel-elevated min-[769px]:hover:text-panel-text",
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
							)}
						/>
					) : null}
					{isOnHold && errors.on_hold_expire_duration?.message ? (
						<p role="alert" className="text-xs text-red-700 dark:text-red-400">
							{errors.on_hold_expire_duration.message}
						</p>
					) : null}
				</div>
			</div>

			{ipLimitEditable || speedLimitEditable ? (
				<div className="grid grid-cols-1 gap-4 rounded-[16px] border border-panel-border/65 bg-panel-elevated/15 p-3.5 sm:grid-cols-2 sm:p-4">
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
										unit={speedUnit}
										disabled={disabled}
										invalid={!!errors.speed_limit}
									/>
								</FormField>
							)}
						/>
					) : null}
				</div>
			) : null}

			<div className="flex flex-col gap-3">
				<UserAutoRenewSection
					open={autoRenewOpen}
					onOpenChange={onAutoRenewOpenChange}
					disabled={disabled}
					rules={autoRenewRules}
					ruleDraft={ruleDraft}
					setRuleDraft={setRuleDraft}
					onStartRuleDraft={onStartRuleDraft}
					onSaveRuleDraft={onSaveRuleDraft}
					onDeleteRule={onDeleteRule}
				/>

				<UserOtherInfoSection
					open={otherInfoOpen}
					onOpenChange={onOtherInfoOpenChange}
					form={form}
					knownUserTags={knownUserTags}
				/>
			</div>

			{error ? (
				<Alert variant="destructive">
					<AlertDescription>{error}</AlertDescription>
				</Alert>
			) : null}
		</div>
	);
};
