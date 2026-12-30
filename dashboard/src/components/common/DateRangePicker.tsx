import DatePicker from "components/common/DatePicker";
import { Button } from "components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "components/ui/popover";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "components/ui/tabs";
import dayjs, { type ManipulateType } from "dayjs";
import { useBreakpointValue } from "hooks/useBreakpointValue";
import { useDisclosure } from "hooks/useDisclosure";
import { cn } from "lib/cn";
import { resolveAppLanguageCode } from "lib/language";
import { Calendar } from "lucide-react";
import { type FC, type ReactNode, useEffect, useId, useState } from "react";
import { useTranslation } from "react-i18next";
import {
	formatLocalizedDateTime,
	formatLocalizedNumber,
	isPersianLanguage,
} from "utils/userFormatting";

type DateType = Date | null;

export type DateRangeValue = {
	start: Date;
	end: Date;
	presetKey?: string;
	key?: string;
	unit?: "hour" | "day" | "week" | "month";
};

export type DateRangePickerProps = {
	value: DateRangeValue;
	onChange: (value: DateRangeValue) => void;
	presets?: Array<{
		key: string;
		label: string;
		amount: number;
		unit: "hour" | "day" | "week" | "month";
	}>;
	defaultPreset?: string;
	showPresets?: boolean;
	className?: string;
};

const FilterItem = ({
	name,
	value,
	onSelect,
	children,
}: {
	name: string;
	value: string;
	onSelect: (value: string) => void;
	children: ReactNode;
}) => (
	<label className="cursor-pointer">
		<input
			type="radio"
			name={name}
			value={value}
			onChange={() => onSelect(value)}
			className="peer sr-only"
		/>
		<div className="flex h-8 w-full items-center justify-center rounded-[10px] border border-panel-border bg-panel-elevated/45 px-2.5 text-center text-xs font-medium text-panel-text-secondary transition-colors select-none min-[769px]:hover:border-panel-border-strong min-[769px]:hover:bg-panel-elevated min-[769px]:hover:text-panel-text peer-checked:border-panel-accent peer-checked:bg-panel-accent peer-checked:text-white peer-focus-visible:ring-2 peer-focus-visible:ring-panel-accent/50 max-md:min-h-10">
			{children}
		</div>
	</label>
);

const FILTER_OPTION_TYPES = {
	h: "hour",
	d: "day",
	w: "week",
	m: "month",
	y: "year",
} as const;

export const DateRangePicker: FC<DateRangePickerProps> = ({
	value,
	onChange,
	presets = [
		{ key: "24h", label: "24H", amount: 24, unit: "hour" },
		{ key: "7d", label: "7D", amount: 7, unit: "day" },
		{ key: "30d", label: "30D", amount: 30, unit: "day" },
		{ key: "90d", label: "90D", amount: 90, unit: "day" },
	],
	defaultPreset = "30d",
	showPresets = true,
	className,
}) => {
	const { t, i18n } = useTranslation();
	const lang = i18n.resolvedLanguage || i18n.language || "en";
	const isFa = isPersianLanguage(lang);
	const isRTL = i18n.dir(i18n.language) === "rtl";
	const { isOpen, onOpen, onClose } = useDisclosure();
	const radioGroupName = useId();
	const relativeGroupName = `relative-filter-${radioGroupName}`;

	const customFilterOptions = useBreakpointValue({
		base: [
			{ title: "hours", options: ["1h", "3h", "6h", "12h"] },
			{ title: "days", options: ["1d", "2d", "3d", "4d"] },
			{ title: "weeks", options: ["1w", "2w", "3w", "4w"] },
			{ title: "months", options: ["1m", "2m", "3m", "6m"] },
		],
		md: [
			{ title: "hours", options: ["1h", "2h", "3h", "6h", "8h", "12h"] },
			{ title: "days", options: ["1d", "2d", "3d", "4d", "5d", "6d"] },
			{ title: "weeks", options: ["1w", "2w", "3w", "4w"] },
			{ title: "months", options: ["1m", "2m", "3m", "6m", "8m"] },
		],
	}) ?? [
		{ title: "hours", options: ["1h", "3h", "6h", "12h"] },
		{ title: "days", options: ["1d", "2d", "3d", "4d"] },
		{ title: "weeks", options: ["1w", "2w", "3w", "4w"] },
		{ title: "months", options: ["1m", "2m", "3m", "6m"] },
	];

	const [tabIndex, setTabIndex] = useState(0);
	const [startDate, setStartDate] = useState<DateType>(value.start);
	const [endDate, setEndDate] = useState<DateType>(value.end);
	const [selectedPreset, setSelectedPreset] = useState<string>(
		value.presetKey || value.key || defaultPreset,
	);

	const monthsShown = useBreakpointValue({ base: 1, md: 2 }) ?? 1;

	useEffect(() => {
		setStartDate(value.start);
		setEndDate(value.end);
		setSelectedPreset(value.presetKey || value.key || defaultPreset);
	}, [value, defaultPreset]);

	const handlePresetChange = (presetKey: string) => {
		const preset = presets.find((p) => p.key === presetKey);
		if (!preset) return;

		const alignUnit: ManipulateType = preset.unit === "hour" ? "hour" : "day";
		const end = dayjs().utc().endOf(alignUnit);
		const start = end
			.subtract(preset.amount, preset.unit as ManipulateType)
			.add(1, alignUnit)
			.startOf(alignUnit);

		setSelectedPreset(presetKey);
		onChange({
			start: start.toDate(),
			end: end.toDate(),
			presetKey,
			key: presetKey,
			unit: preset.unit,
		});
		onClose();
	};

	const handleRelativeChange = (raw: string) => {
		const num = Number(raw.substring(0, raw.length - 1));
		const unit =
			FILTER_OPTION_TYPES[
				raw[raw.length - 1] as keyof typeof FILTER_OPTION_TYPES
			];
		const alignUnit: ManipulateType = unit === "hour" ? "hour" : "day";
		const end = dayjs().utc().endOf(alignUnit);
		const start = end
			.subtract(num, unit as ManipulateType)
			.add(1, alignUnit)
			.startOf(alignUnit);

		onChange({
			start: start.toDate(),
			end: end.toDate(),
			presetKey: "custom",
			key: "custom",
			unit: unit === "hour" ? "hour" : "day",
		});
		onClose();
	};

	const handleAbsoluteChange = (dates: [DateType, DateType]) => {
		const [start, end] = dates;
		if (endDate && !end) {
			setStartDate(null);
			setEndDate(null);
			return;
		}
		setStartDate(start);
		setEndDate(end);
		if (start && end) {
			const startDay = dayjs(start);
			const endDay = dayjs(end);
			const [minDate, maxDate] = startDay.isBefore(endDay)
				? [startDay, endDay]
				: [endDay, startDay];
			const startAligned = minDate.startOf("day").toDate();
			const endAligned = maxDate.endOf("day").toDate();
			const isSingleDay = minDate.isSame(maxDate, "day");
			onChange({
				start: startAligned,
				end: endAligned,
				presetKey: "custom",
				key: "custom",
				unit: isSingleDay ? "hour" : "day",
			});
			onClose();
		}
	};

	const formatPresetLabel = (preset: {
		label: string;
		amount: number;
		unit: "hour" | "day" | "week" | "month";
	}) => {
		if (!isFa) return preset.label;
		const num = formatLocalizedNumber(preset.amount, lang, {
			useGrouping: false,
		});
		const unitMap = {
			hour: "ساعت",
			day: "روز",
			week: "هفته",
			month: "ماه",
		} as const;
		return `${num} ${unitMap[preset.unit]}`;
	};

	const formatRelativeOption = (option: string) => {
		if (!isFa) return option;
		const num = Number(option.slice(0, -1));
		const suffix = option[option.length - 1];
		const unitMap: Record<string, string> = {
			h: "ساعت",
			d: "روز",
			w: "هفته",
			m: "ماه",
		};
		return `${formatLocalizedNumber(num, lang, { useGrouping: false })} ${unitMap[suffix] ?? ""}`.trim();
	};

	const startLabel = isFa
		? (formatLocalizedDateTime(value.start.getTime(), lang, {
				includeTime: false,
			}) ?? dayjs(value.start).format("YYYY-MM-DD"))
		: dayjs(value.start).format("YYYY-MM-DD");
	const endLabel = isFa
		? (formatLocalizedDateTime(value.end.getTime(), lang, {
				includeTime: false,
			}) ?? dayjs(value.end).format("YYYY-MM-DD"))
		: dayjs(value.end).format("YYYY-MM-DD");
	const rangeLabel =
		startLabel === endLabel ? startLabel : `${startLabel} – ${endLabel}`;

	return (
		<div
			className={cn(
				"flex flex-wrap items-center justify-start gap-1.5 md:justify-end",
				className,
			)}
		>
			{showPresets && (
				<div className="inline-flex flex-wrap items-center gap-1 rounded-[12px] border border-panel-border bg-panel-elevated/45 p-1">
					{presets.map((preset) => {
						const active = selectedPreset === preset.key;
						return (
							<Button
								key={preset.key}
								type="button"
								onClick={() => handlePresetChange(preset.key)}
								size="xs"
								variant="ghost"
								className={cn(
									"h-7 min-w-[40px] rounded-[9px] px-2 text-xs font-medium transition-colors max-md:min-h-9",
									isFa
										? "[font-variant-numeric:normal] [font-feature-settings:normal]"
										: "rb-tabular tabular-nums",
									active
										? "bg-panel-accent text-white shadow-2xs min-[769px]:hover:bg-panel-accent-hover min-[769px]:hover:text-white"
										: "text-panel-text-secondary min-[769px]:hover:bg-panel-surface min-[769px]:hover:text-panel-text",
								)}
							>
								<span
									dir={isFa ? "rtl" : "ltr"}
									className="inline-block [unicode-bidi:isolate]"
								>
									{formatPresetLabel(preset)}
								</span>
							</Button>
						);
					})}
				</div>
			)}

			<Popover
				open={isOpen}
				onOpenChange={(open) => (open ? onOpen() : onClose())}
			>
				<PopoverTrigger asChild>
					<Button
						type="button"
						variant="outline"
						size="sm"
						className={cn(
							"h-9 max-w-full gap-1.5 rounded-[12px] border-panel-border bg-panel-surface px-3 text-xs font-medium text-panel-text shadow-2xs min-[769px]:hover:border-panel-border-strong min-[769px]:hover:bg-panel-elevated min-[769px]:hover:text-panel-text max-md:min-h-11",
							isFa
								? "[font-variant-numeric:normal] [font-feature-settings:normal]"
								: "rb-tabular tabular-nums",
						)}
					>
						<Calendar
							aria-hidden="true"
							className="size-3.5 shrink-0 text-panel-text-muted"
						/>
						<span
							dir={isFa ? "rtl" : "ltr"}
							className="truncate [unicode-bidi:isolate]"
						>
							{rangeLabel}
						</span>
					</Button>
				</PopoverTrigger>
				<PopoverContent
					dir={isRTL ? "rtl" : "ltr"}
					align="end"
					collisionPadding={12}
					onCloseAutoFocus={(event) => event.preventDefault()}
					className="z-[13000] w-fit max-w-[calc(100vw-24px)] rounded-[16px] border border-panel-border bg-panel-surface p-0 text-panel-text shadow-[0_18px_48px_-12px_rgba(0,0,0,0.45)] focus:outline-none"
				>
					<Tabs
						dir={isRTL ? "rtl" : "ltr"}
						value={String(tabIndex)}
						onValueChange={(next) => setTabIndex(Number(next))}
						className="w-full"
					>
						<div className="border-b border-panel-border/70 px-3 py-2.5">
							<TabsList className="w-full rounded-[10px]">
								<TabsTrigger value="0" className="text-xs">
									{t("userDialog.relative")}
								</TabsTrigger>
								<TabsTrigger value="1" className="text-xs">
									{t("userDialog.absolute")}
								</TabsTrigger>
							</TabsList>
						</div>

						<TabsContent value="0" className="mt-0 p-3">
							<div className="flex flex-col items-stretch gap-3">
								{customFilterOptions.map((row) => (
									<div key={row.title} className="flex flex-col gap-1.5">
										<p className="text-[11px] font-medium text-panel-text-muted">
											{t(`userDialog.${row.title}`, row.title)}
										</p>
										<div
											role="radiogroup"
											style={{
												gridTemplateColumns: `repeat(${row.options.length}, minmax(0, 1fr))`,
											}}
											className="grid w-full gap-1.5"
										>
											{row.options.map((option) => (
												<FilterItem
													key={option}
													name={relativeGroupName}
													value={option}
													onSelect={handleRelativeChange}
												>
													<span
														dir={isFa ? "rtl" : "ltr"}
														className={cn(
															"inline-block [unicode-bidi:isolate]",
															isFa
																? "[font-variant-numeric:normal] [font-feature-settings:normal]"
																: "rb-tabular tabular-nums",
														)}
													>
														{formatRelativeOption(option)}
													</span>
												</FilterItem>
											))}
										</div>
									</div>
								))}
							</div>
						</TabsContent>
						<TabsContent value="1" className="datepicker-panel mt-0 p-3">
							<div className="flex flex-col items-center gap-2">
								<DatePicker
									locale={resolveAppLanguageCode(
										i18n.language || i18n.resolvedLanguage,
									)}
									selected={startDate}
									onChange={handleAbsoluteChange}
									startDate={startDate}
									endDate={endDate}
									selectsRange
									maxDate={new Date()}
									monthsShown={monthsShown}
									peekNextMonth={false}
									inline
								/>
							</div>
						</TabsContent>
					</Tabs>
				</PopoverContent>
			</Popover>
		</div>
	);
};
