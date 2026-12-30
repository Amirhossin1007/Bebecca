import { buttonVariants } from "components/ui/button";
import { NumberField } from "components/ui/number-field";
import { Popover, PopoverContent, PopoverTrigger } from "components/ui/popover";
import dayjs from "dayjs";
import { cn } from "lib/cn";
import { CalendarIcon, ChevronLeft, ChevronRight } from "lucide-react";
import { type FC, useEffect, useState } from "react";
import { useTranslation } from "react-i18next";
import {
	addJalaliMonths,
	isSameJalaliDay,
	JALALI_MONTH_NAMES,
	JALALI_WEEKDAYS_SHORT,
	jalaliDayOfWeekSaturdayStart,
	jalaliMonthLength,
	toGregorianDate,
	toJalali,
} from "utils/jalali";
import {
	formatLocalizedNumber,
	isPersianLanguage,
	toPersianDigits,
} from "utils/userFormatting";

type QuickSelect = { label: string; onClick: () => void };

type DateTimeFieldProps = {
	id?: string;
	value: Date | null;
	onChange: (date: Date | null) => void;
	placeholder: string;
	disabled?: boolean;
	minDate?: Date;
	quickSelects: QuickSelect[];
};

const clamp = (value: number, low: number, high: number) =>
	Math.min(high, Math.max(low, value));
const pad = (value: number) => String(value).padStart(2, "0");

export const DateTimeField: FC<DateTimeFieldProps> = ({
	id,
	value,
	onChange,
	placeholder,
	disabled = false,
	minDate,
	quickSelects,
}) => {
	const { t, i18n } = useTranslation();
	const lang = i18n.resolvedLanguage || i18n.language || "en";
	const isFa = isPersianLanguage(lang);
	const isRTL = i18n.dir(i18n.language) === "rtl";
	const [open, setOpen] = useState(false);

	const selected = value ? dayjs(value) : null;
	const [month, setMonth] = useState(() =>
		(selected ?? dayjs()).startOf("month"),
	);
	const [jalaliMonth, setJalaliMonth] = useState(() => {
		const initial = toJalali(value ?? new Date());
		return { jy: initial.jy, jm: initial.jm };
	});
	const [time, setTime] = useState(() => ({
		hour: selected?.hour() ?? 12,
		minute: selected?.minute() ?? 0,
	}));

	const timestamp = value ? value.getTime() : null;
	useEffect(() => {
		if (timestamp === null) return;
		const nextDate = new Date(timestamp);
		const next = dayjs(timestamp);
		setMonth(next.startOf("month"));
		const j = toJalali(nextDate);
		setJalaliMonth({ jy: j.jy, jm: j.jm });
		setTime({ hour: next.hour(), minute: next.minute() });
	}, [timestamp]);

	const minDay = minDate ? dayjs(minDate).startOf("day") : null;
	const isBeforeMin = (date: dayjs.Dayjs) =>
		Boolean(minDay && date.startOf("day").isBefore(minDay));

	const todayDate = new Date();
	const today = dayjs(todayDate);
	const todayJalali = toJalali(todayDate);
	const selectedJalali = value ? toJalali(value) : null;

	const pickGregorianDay = (day: number) => {
		const next = month
			.date(day)
			.hour(time.hour)
			.minute(time.minute)
			.second(0)
			.millisecond(0);
		if (isBeforeMin(next)) return;
		onChange(next.toDate());
	};

	const pickJalaliDay = (jd: number) => {
		const nextDate = toGregorianDate(
			jalaliMonth.jy,
			jalaliMonth.jm,
			jd,
			time.hour,
			time.minute,
		);
		if (isBeforeMin(dayjs(nextDate))) return;
		onChange(nextDate);
	};

	const applyTime = (hour: number, minute: number) => {
		setTime({ hour, minute });
		if (selected) {
			onChange(
				selected.hour(hour).minute(minute).second(0).millisecond(0).toDate(),
			);
		}
	};

	const formattedTriggerValue = (() => {
		if (!selected || !value) return null;
		if (isFa) {
			const j = toJalali(value);
			const text = `${j.jy}/${pad(j.jm)}/${pad(j.jd)} ${pad(selected.hour())}:${pad(selected.minute())}`;
			return toPersianDigits(text);
		}
		return selected.format("YYYY/MM/DD HH:mm");
	})();

	const monthTitle = isFa
		? `${JALALI_MONTH_NAMES[jalaliMonth.jm - 1]} ${formatLocalizedNumber(jalaliMonth.jy, lang, { useGrouping: false })}`
		: month.format("MMMM YYYY");

	const leadingBlanks = isFa
		? Array.from(
				{
					length: jalaliDayOfWeekSaturdayStart(
						jalaliMonth.jy,
						jalaliMonth.jm,
						1,
					),
				},
				(_, idx) => `jblank-${idx + 1}`,
			)
		: Array.from({ length: month.day() }, (_, idx) => `blank-${idx + 1}`);

	const days = isFa
		? Array.from(
				{ length: jalaliMonthLength(jalaliMonth.jy, jalaliMonth.jm) },
				(_, idx) => idx + 1,
			)
		: Array.from({ length: month.daysInMonth() }, (_, idx) => idx + 1);

	const weekdays = isFa
		? [...JALALI_WEEKDAYS_SHORT]
		: Array.from({ length: 7 }, (_, index) =>
				dayjs().startOf("week").add(index, "day").format("dd"),
			);

	const goPrevMonth = () => {
		if (isFa) {
			setJalaliMonth((current) => addJalaliMonths(current.jy, current.jm, -1));
			return;
		}
		setMonth((current) => current.subtract(1, "month"));
	};

	const goNextMonth = () => {
		if (isFa) {
			setJalaliMonth((current) => addJalaliMonths(current.jy, current.jm, 1));
			return;
		}
		setMonth((current) => current.add(1, "month"));
	};

	return (
		<Popover open={open} onOpenChange={setOpen}>
			<PopoverTrigger asChild>
				<button
					id={id}
					type="button"
					disabled={disabled}
					className="flex h-9 w-full min-w-0 cursor-pointer touch-manipulation items-center gap-2 rounded-[12px] border border-panel-border/85 bg-panel-elevated/35 px-3 text-start text-sm text-panel-text shadow-xs outline-none transition-[color,background-color,border-color,box-shadow] duration-150 ease-[cubic-bezier(0.23,1,0.32,1)] focus-visible:border-panel-accent focus-visible:bg-panel-elevated/60 focus-visible:ring-[3px] focus-visible:ring-panel-accent/20 disabled:cursor-not-allowed disabled:opacity-50 min-[769px]:hover:border-panel-border-strong max-md:min-h-11 max-md:text-base"
				>
					<CalendarIcon
						aria-hidden="true"
						className="size-4 shrink-0 text-panel-text-muted"
					/>
					<span
						className={cn(
							"truncate text-start",
							!selected && "text-panel-text-muted",
						)}
					>
						{formattedTriggerValue ? (
							<span
								dir="ltr"
								className={cn(
									"inline-block [unicode-bidi:isolate]",
									isFa
										? "[font-variant-numeric:normal] [font-feature-settings:normal]"
										: "rb-tabular tabular-nums",
								)}
							>
								{formattedTriggerValue}
							</span>
						) : (
							placeholder
						)}
					</span>
				</button>
			</PopoverTrigger>
			<PopoverContent
				dir={isRTL ? "rtl" : "ltr"}
				side="bottom"
				align="start"
				sideOffset={6}
				avoidCollisions
				collisionPadding={12}
				className="z-[13100] max-h-[var(--radix-popover-content-available-height)] w-[min(19rem,calc(100vw-24px))] overflow-y-auto rounded-[18px] border border-panel-border bg-panel-surface p-3 text-panel-text shadow-[0_18px_48px_-12px_rgba(0,0,0,0.45)]"
			>
				<div className="flex flex-col gap-3">
					{quickSelects.length > 0 ? (
						<div className="flex flex-wrap gap-1.5">
							{quickSelects.map((option) => (
								<button
									key={option.label}
									type="button"
									onClick={option.onClick}
									className={cn(
										buttonVariants({ variant: "outline", size: "xs" }),
										"h-7 flex-1 rounded-[9px] border-panel-border/80 bg-panel-elevated/35 px-2 text-xs font-medium text-panel-text-secondary min-[769px]:hover:border-panel-border-strong min-[769px]:hover:bg-panel-elevated min-[769px]:hover:text-panel-text max-md:min-h-10",
										isFa &&
											"[font-variant-numeric:normal] [font-feature-settings:normal]",
									)}
								>
									{option.label}
								</button>
							))}
						</div>
					) : null}

					<div className="flex items-center justify-between gap-2">
						<span
							className={cn(
								"text-sm font-semibold text-panel-text",
								isFa
									? "[font-variant-numeric:normal] [font-feature-settings:normal]"
									: "rb-tabular tabular-nums",
							)}
						>
							{monthTitle}
						</span>
						<div className="flex items-center gap-0.5">
							<button
								type="button"
								aria-label={t("dateTimePicker.previousMonth")}
								onClick={goPrevMonth}
								className={cn(
									buttonVariants({ variant: "ghost", size: "icon-sm" }),
									"rounded-[9px] text-panel-text-secondary max-md:size-10",
								)}
							>
								<ChevronLeft className="size-4 rtl:rotate-180" />
							</button>
							<button
								type="button"
								aria-label={t("dateTimePicker.nextMonth")}
								onClick={goNextMonth}
								className={cn(
									buttonVariants({ variant: "ghost", size: "icon-sm" }),
									"rounded-[9px] text-panel-text-secondary max-md:size-10",
								)}
							>
								<ChevronRight className="size-4 rtl:rotate-180" />
							</button>
						</div>
					</div>

					<div className="grid grid-cols-7 justify-items-center gap-y-1 text-center">
						{weekdays.map((name) => (
							<span
								key={name}
								className="pb-1 text-[11px] font-medium text-panel-text-muted"
							>
								{name}
							</span>
						))}
						{leadingBlanks.map((blankKey) => (
							<span key={blankKey} />
						))}
						{days.map((day) => {
							const isSelected = isFa
								? selectedJalali
									? isSameJalaliDay(selectedJalali, {
											jy: jalaliMonth.jy,
											jm: jalaliMonth.jm,
											jd: day,
										})
									: false
								: selected
									? selected.isSame(month.date(day), "day")
									: false;
							const isToday = isFa
								? isSameJalaliDay(todayJalali, {
										jy: jalaliMonth.jy,
										jm: jalaliMonth.jm,
										jd: day,
									})
								: today.isSame(month.date(day), "day");
							const candidateDate = isFa
								? dayjs(
										toGregorianDate(
											jalaliMonth.jy,
											jalaliMonth.jm,
											day,
											23,
											59,
										),
									)
								: month.date(day);
							const disabledDay = isBeforeMin(candidateDate);
							const label = isFa
								? formatLocalizedNumber(day, lang, { useGrouping: false })
								: day;

							return (
								<button
									key={day}
									type="button"
									disabled={disabledDay}
									aria-pressed={isSelected}
									onClick={() =>
										isFa ? pickJalaliDay(day) : pickGregorianDay(day)
									}
									className={cn(
										buttonVariants({
											variant: isSelected ? "default" : "ghost",
											size: "icon-sm",
										}),
										"size-8 rounded-[9px] text-xs font-medium max-md:size-9",
										isFa
											? "[font-variant-numeric:normal] [font-feature-settings:normal]"
											: "rb-tabular tabular-nums",
										isSelected &&
											"bg-panel-accent font-semibold text-white min-[769px]:hover:bg-panel-accent-hover min-[769px]:hover:text-white",
										!isSelected &&
											isToday &&
											"border border-panel-accent/60 font-semibold text-panel-accent",
										disabledDay && "opacity-35",
									)}
								>
									{label}
								</button>
							);
						})}
					</div>

					<div
						dir="ltr"
						className="flex items-center justify-center gap-1.5 border-t border-panel-border/70 pt-3"
					>
						<div className="w-[74px]">
							<NumberField
								aria-label={t("dateTimePicker.time")}
								value={pad(time.hour)}
								inputMode="numeric"
								min={0}
								max={23}
								onChange={(raw) => {
									const parsed = Number.parseInt(raw, 10);
									if (!Number.isNaN(parsed)) {
										applyTime(clamp(parsed, 0, 23), time.minute);
									}
								}}
							/>
						</div>
						<span className="text-sm font-semibold text-panel-text-muted">
							:
						</span>
						<div className="w-[74px]">
							<NumberField
								aria-label={t("dateTimePicker.time")}
								value={pad(time.minute)}
								inputMode="numeric"
								min={0}
								max={59}
								onChange={(raw) => {
									const parsed = Number.parseInt(raw, 10);
									if (!Number.isNaN(parsed)) {
										applyTime(time.hour, clamp(parsed, 0, 59));
									}
								}}
							/>
						</div>
					</div>

					<div className="flex items-center justify-between gap-2 pt-0.5">
						<button
							type="button"
							onClick={() => onChange(null)}
							className={cn(
								buttonVariants({ variant: "ghost", size: "sm" }),
								"h-8 rounded-[10px] px-3 text-xs font-medium text-panel-text-secondary max-md:min-h-11",
							)}
						>
							{t("clear")}
						</button>
						<button
							type="button"
							onClick={() => setOpen(false)}
							className={cn(
								buttonVariants({ size: "sm" }),
								"h-8 rounded-[10px] bg-panel-accent px-4 text-xs font-semibold text-white min-[769px]:hover:bg-panel-accent-hover min-[769px]:hover:text-white max-md:min-h-11",
							)}
						>
							{t("dateTimePicker.done")}
						</button>
					</div>
				</div>
			</PopoverContent>
		</Popover>
	);
};
