import { AppleEmojiText } from "components/common/AppleEmojiText";
import { Badge } from "components/ui/badge";
import { Button } from "components/ui/button";
import { cn } from "lib/cn";
import { Check, Copy, Link2, QrCode } from "lucide-react";
import type { FC } from "react";
import { useTranslation } from "react-i18next";
import { formatLocalizedNumber, isPersianLanguage } from "utils/userFormatting";
import type { ConfigLinkItem, SubscriptionLinkItem } from "./userDialog.types";

type UserLinksTabProps = {
	username: string | null;
	subscriptionLinks: SubscriptionLinkItem[];
	configItems: ConfigLinkItem[];
	configLinksText: string;
	copiedKey: string | null;
	onCopy: (key: string, value: string) => void;
	onOpenQr: (links: string[], subLink: string | null) => void;
};

const getProtocolLabel = (link: string) => {
	const schemeEnd = link.indexOf("://");
	if (schemeEnd <= 0) return "";
	const raw = link.slice(0, schemeEnd).toLowerCase();
	if (raw === "ss") return "SS";
	return raw.toUpperCase();
};

export const UserLinksTab: FC<UserLinksTabProps> = ({
	subscriptionLinks,
	configItems,
	configLinksText,
	copiedKey,
	onCopy,
	onOpenQr,
}) => {
	const { t, i18n } = useTranslation();
	const lang = i18n.resolvedLanguage || i18n.language || "en";
	const isFa = isPersianLanguage(lang);

	return (
		<div className="flex flex-col gap-5">
			<section className="flex flex-col gap-2">
				<div className="flex items-center justify-between gap-2">
					<span className="text-xs font-semibold text-panel-text-secondary">
						{t("userDialog.links.subscription")}
					</span>
				</div>

				{subscriptionLinks.length === 0 ? (
					<div className="rounded-[14px] border border-panel-border bg-panel-elevated/25 px-4 py-6 text-center text-sm text-panel-text-muted">
						{t("userDialog.links.noSubscription")}
					</div>
				) : (
					<div className="divide-y divide-panel-border/60 rounded-[14px] border border-panel-border bg-panel-elevated/25">
						{subscriptionLinks.map((item) => {
							const isCopied = copiedKey === item.key;
							return (
								<div
									key={item.key}
									className="flex items-center justify-between gap-3 px-3.5 py-2.5"
								>
									<div className="flex min-w-0 flex-1 flex-col gap-0.5">
										<div className="flex min-w-0 flex-wrap items-center gap-1.5">
											<Link2
												aria-hidden="true"
												className="size-3.5 shrink-0 text-panel-text-muted"
											/>
											<span className="truncate text-[13px] font-medium text-panel-text">
												<AppleEmojiText>{item.label}</AppleEmojiText>
											</span>
											{item.key === "key" ? (
												<Badge
													variant="secondary"
													className="border-0 bg-panel-accent/12 text-[11px] font-medium text-panel-accent"
												>
													{t("userDialog.links.recommended")}
												</Badge>
											) : null}
										</div>
										<p
											dir="ltr"
											title={item.url}
											className="truncate text-start text-[11px] text-panel-text-muted [unicode-bidi:isolate]"
										>
											{item.url}
										</p>
									</div>

									<div className="flex shrink-0 items-center gap-1">
										<Button
											type="button"
											variant="ghost"
											size="icon-sm"
											aria-label={t("a11y.copySubscriptionLink")}
											title={isCopied ? t("copied") : t("copy")}
											onClick={() => onCopy(item.key, item.url)}
											className={cn(
												"rounded-[10px] max-md:size-11",
												isCopied
													? "bg-green-600/12 text-green-700 dark:bg-panel-success/12 dark:text-panel-success min-[769px]:hover:bg-green-600/18 min-[769px]:hover:text-green-700 dark:min-[769px]:hover:bg-panel-success/18 dark:min-[769px]:hover:text-panel-success"
													: "text-panel-text-secondary min-[769px]:hover:bg-panel-elevated min-[769px]:hover:text-panel-text",
											)}
										>
											{isCopied ? (
												<Check aria-hidden="true" />
											) : (
												<Copy aria-hidden="true" />
											)}
										</Button>
										<Button
											type="button"
											variant="ghost"
											size="icon-sm"
											aria-label={t("a11y.subscriptionQr")}
											title={t("userDialog.links.qr")}
											onClick={() => onOpenQr([], item.url)}
											className="rounded-[10px] text-panel-text-secondary min-[769px]:hover:bg-panel-elevated min-[769px]:hover:text-panel-text max-md:size-11"
										>
											<QrCode aria-hidden="true" />
										</Button>
									</div>
								</div>
							);
						})}
					</div>
				)}
			</section>

			<section className="flex flex-col gap-2">
				<div className="flex items-center justify-between gap-2">
					<div className="flex items-center gap-2">
						<span className="text-xs font-semibold text-panel-text-secondary">
							{t("userDialog.links.configs")}
						</span>
						{configItems.length > 0 ? (
							<span
								dir={isFa ? "rtl" : "ltr"}
								className={cn(
									"inline-flex min-w-5 items-center justify-center rounded-full bg-panel-elevated px-1.5 py-0.5 text-[11px] font-semibold leading-none text-panel-text-muted [unicode-bidi:isolate]",
									isFa
										? "[font-variant-numeric:normal] [font-feature-settings:normal]"
										: "rb-tabular tabular-nums",
								)}
							>
								{formatLocalizedNumber(configItems.length, lang, {
									useGrouping: false,
								})}
							</span>
						) : null}
					</div>
					{configItems.length > 0 ? (
						<Button
							type="button"
							variant="outline"
							size="sm"
							onClick={() => onCopy("all", configLinksText)}
							className={cn(
								"h-8 gap-1.5 rounded-[10px] px-2.5 text-xs font-medium shadow-none max-md:min-h-11",
								copiedKey === "all"
									? "border-green-600/40 bg-green-600/12 text-green-700 dark:border-panel-success/45 dark:bg-panel-success/15 dark:text-panel-success min-[769px]:hover:bg-green-600/18 min-[769px]:hover:text-green-700 dark:min-[769px]:hover:text-panel-success"
									: "border-panel-border bg-panel-surface text-panel-text-secondary min-[769px]:hover:border-panel-border-strong min-[769px]:hover:bg-panel-elevated min-[769px]:hover:text-panel-text",
							)}
						>
							{copiedKey === "all" ? (
								<Check aria-hidden="true" className="size-3.5" />
							) : (
								<Copy aria-hidden="true" className="size-3.5" />
							)}
							{copiedKey === "all"
								? t("copied")
								: t("userDialog.links.copyAllConfigs")}
						</Button>
					) : null}
				</div>

				{configItems.length === 0 ? (
					<div className="rounded-[14px] border border-panel-border bg-panel-elevated/25 px-4 py-6 text-center text-sm text-panel-text-muted">
						{t("userDialog.links.noConfigs")}
					</div>
				) : (
					<div className="divide-y divide-panel-border/60 rounded-[14px] border border-panel-border bg-panel-elevated/25">
						{configItems.map((item, index) => {
							const itemKey = `config-${index}`;
							const isCopied = copiedKey === itemKey;
							const protocol = getProtocolLabel(item.link);
							return (
								<div
									key={`${item.link}-${index}`}
									className="flex items-center justify-between gap-2 px-3.5 py-2"
								>
									<div className="flex min-w-0 flex-1 items-center gap-2">
										{protocol ? (
											<span
												dir="ltr"
												className="shrink-0 rounded-[7px] border border-panel-border/80 bg-panel-surface px-1.5 py-0.5 text-[10px] font-semibold leading-none tracking-wide text-panel-text-muted [unicode-bidi:isolate]"
											>
												{protocol}
											</span>
										) : null}
										<span className="min-w-0 flex-1 truncate text-start text-[13px] font-medium text-panel-text">
											<span
												dir="ltr"
												className="inline-block max-w-full truncate [unicode-bidi:isolate]"
											>
												<AppleEmojiText>{item.label}</AppleEmojiText>
											</span>
										</span>
									</div>
									<div className="flex shrink-0 items-center gap-1">
										<Button
											type="button"
											variant="ghost"
											size="icon-sm"
											aria-label={t("a11y.copyConfig")}
											title={isCopied ? t("copied") : t("copy")}
											onClick={() => onCopy(itemKey, item.link)}
											className={cn(
												"rounded-[10px] max-md:size-11",
												isCopied
													? "bg-green-600/12 text-green-700 dark:bg-panel-success/12 dark:text-panel-success min-[769px]:hover:bg-green-600/18 min-[769px]:hover:text-green-700 dark:min-[769px]:hover:bg-panel-success/18 dark:min-[769px]:hover:text-panel-success"
													: "text-panel-text-secondary min-[769px]:hover:bg-panel-elevated min-[769px]:hover:text-panel-text",
											)}
										>
											{isCopied ? (
												<Check aria-hidden="true" />
											) : (
												<Copy aria-hidden="true" />
											)}
										</Button>
										<Button
											type="button"
											variant="ghost"
											size="icon-sm"
											aria-label={t("a11y.configQr")}
											title={t("userDialog.links.qr")}
											onClick={() => onOpenQr([item.link], null)}
											className="rounded-[10px] text-panel-text-secondary min-[769px]:hover:bg-panel-elevated min-[769px]:hover:text-panel-text max-md:size-11"
										>
											<QrCode aria-hidden="true" />
										</Button>
									</div>
								</div>
							);
						})}
					</div>
				)}
			</section>
		</div>
	);
};
