import { Badge } from "components/ui/badge";
import { Button } from "components/ui/button";
import { Check, Copy, QrCode } from "lucide-react";
import type { FC } from "react";
import { useTranslation } from "react-i18next";
import type {
	ConfigLinkItem,
	SubscriptionLinkItem,
} from "./userDialog.types";

type UserLinksTabProps = {
	username: string | null;
	subscriptionLinks: SubscriptionLinkItem[];
	configItems: ConfigLinkItem[];
	configLinksText: string;
	copiedKey: string | null;
	onCopy: (key: string, value: string) => void;
	onOpenQr: (links: string[], subLink: string | null) => void;
};

export const UserLinksTab: FC<UserLinksTabProps> = ({
	subscriptionLinks,
	configItems,
	configLinksText,
	copiedKey,
	onCopy,
	onOpenQr,
}) => {
	const { t } = useTranslation();

	return (
		<div className="flex flex-col gap-4">
			<div className="flex flex-col gap-2">
				<span className="text-sm font-medium text-panel-text">
					{t("userDialog.links.subscription")}
				</span>
				{subscriptionLinks.length === 0 ? (
					<p className="text-sm text-panel-text-muted">
						{t("userDialog.links.noSubscription")}
					</p>
				) : (
					subscriptionLinks.map((item) => (
						<div
							key={item.key}
							className="flex items-center justify-between gap-2 rounded-[14px] border border-panel-border bg-panel-elevated/40 px-3 py-2"
						>
							<div className="flex min-w-0 items-center gap-2">
								<span className="truncate text-sm text-panel-text">
									{item.label}
								</span>
								{item.key === "key" ? (
									<Badge variant="secondary">
										{t("userDialog.links.recommended")}
									</Badge>
								) : null}
							</div>
							<div className="flex shrink-0 items-center gap-0.5">
								<Button
									variant="ghost"
									size="icon-sm"
									aria-label={t("a11y.copySubscriptionLink")}
									title={copiedKey === item.key ? t("copied") : t("copy")}
									onClick={() => onCopy(item.key, item.url)}
									className="rounded-[10px] max-md:size-11"
								>
									{copiedKey === item.key ? (
										<Check
											aria-hidden="true"
											className="text-emerald-700 dark:text-emerald-400"
										/>
									) : (
										<Copy aria-hidden="true" />
									)}
								</Button>
								<Button
									variant="ghost"
									size="icon-sm"
									aria-label={t("a11y.subscriptionQr")}
									title={t("userDialog.links.qr")}
									onClick={() => onOpenQr([], item.url)}
									className="rounded-[10px] max-md:size-11"
								>
									<QrCode aria-hidden="true" />
								</Button>
							</div>
						</div>
					))
				)}
			</div>

			<div className="flex flex-col gap-2">
				<div className="flex items-center justify-between gap-2">
					<span className="text-sm font-medium text-panel-text">
						{t("userDialog.links.configs")}
					</span>
					{configItems.length > 0 ? (
						<Button
							variant="outline"
							size="sm"
							onClick={() => onCopy("all", configLinksText)}
							className="rounded-[12px] max-md:min-h-11"
						>
							{copiedKey === "all" ? (
								<Check
									aria-hidden="true"
									className="text-emerald-700 dark:text-emerald-400"
								/>
							) : (
								<Copy aria-hidden="true" />
							)}
							{copiedKey === "all"
								? t("copied")
								: t("userDialog.links.copyAllConfigs")}
						</Button>
					) : null}
				</div>
				{configItems.length === 0 ? (
					<p className="text-sm text-panel-text-muted">
						{t("userDialog.links.noConfigs")}
					</p>
				) : (
					configItems.map((item, index) => (
						<div
							key={`${item.link}-${index}`}
							className="flex items-center justify-between gap-2 rounded-[14px] border border-panel-border bg-panel-elevated/40 px-3 py-2"
						>
							<span className="min-w-0 flex-1 truncate text-start text-sm text-panel-text">
								<span
									dir="ltr"
									className="inline-block max-w-full truncate [unicode-bidi:isolate]"
								>
									{item.label}
								</span>
							</span>
							<div className="flex shrink-0 items-center gap-0.5">
								<Button
									variant="ghost"
									size="icon-sm"
									aria-label={t("a11y.copyConfig")}
									title={
										copiedKey === `config-${index}` ? t("copied") : t("copy")
									}
									onClick={() => onCopy(`config-${index}`, item.link)}
									className="rounded-[10px] max-md:size-11"
								>
									{copiedKey === `config-${index}` ? (
										<Check
											aria-hidden="true"
											className="text-emerald-700 dark:text-emerald-400"
										/>
									) : (
										<Copy aria-hidden="true" />
									)}
								</Button>
								<Button
									variant="ghost"
									size="icon-sm"
									aria-label={t("a11y.configQr")}
									title={t("userDialog.links.qr")}
									onClick={() => onOpenQr([item.link], null)}
									className="rounded-[10px] max-md:size-11"
								>
									<QrCode aria-hidden="true" />
								</Button>
							</div>
						</div>
					))
				)}
			</div>
		</div>
	);
};
