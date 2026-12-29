import { AppleEmojiText } from "components/common/AppleEmojiText";
import { Badge } from "components/ui/badge";
import { cn } from "lib/cn";
import type { FC } from "react";
import { useTranslation } from "react-i18next";
import { formatLocalizedNumber, isPersianLanguage } from "utils/userFormatting";

type TagChipsProps = {
	tags?: string[];
	limit?: number;
	className?: string;
};

export const TagChips: FC<TagChipsProps> = ({ tags, limit = 3, className }) => {
	const { i18n } = useTranslation();
	const lang = i18n.resolvedLanguage || i18n.language || "en";
	const isFa = isPersianLanguage(lang);
	if (!tags?.length) {
		return <span className="text-[13px] text-panel-text-muted">–</span>;
	}
	const shown = tags.slice(0, limit);
	const hidden = tags.length - shown.length;
	return (
		<div className={cn("flex min-w-0 flex-wrap items-center gap-1", className)}>
			{shown.map((tag) => (
				<Badge
					key={tag}
					variant="secondary"
					className="max-w-[min(100%,9rem)] truncate font-normal"
				>
					<AppleEmojiText>{tag}</AppleEmojiText>
				</Badge>
			))}
			{hidden > 0 && (
				<Badge
					variant="outline"
					className={cn(
						"font-normal",
						isFa
							? "[font-variant-numeric:normal] [font-feature-settings:normal]"
							: "rb-tabular tabular-nums",
					)}
					title={tags.slice(limit).join(", ")}
				>
					+{formatLocalizedNumber(hidden, lang, { useGrouping: false })}
				</Badge>
			)}
		</div>
	);
};
