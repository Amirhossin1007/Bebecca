import { Button } from "components/ui/button";
import { DataSizeField } from "components/ui/data-size-field";
import {
	Dialog,
	DialogContent,
	DialogDescription,
	DialogFooter,
	DialogHeader,
	DialogTitle,
} from "components/ui/dialog";
import { Label } from "components/ui/label";
import { CirclePlus, X } from "lucide-react";
import { type FC, useState } from "react";
import { useTranslation } from "react-i18next";

const GB_IN_BYTES = 1024 * 1024 * 1024;

export const TRAFFIC_PRESETS_GB = [100, 512, 1024, 2048, 5120] as const;

const PRESET_LABELS: Record<(typeof TRAFFIC_PRESETS_GB)[number], string> = {
	100: "100 GB",
	512: "512 GB",
	1024: "1 TB",
	2048: "2 TB",
	5120: "5 TB",
};

export type TrafficTarget = { kind: "user" | "admin"; name: string };

type AddTrafficDialogProps = {
	target: TrafficTarget | null;
	onClose: () => void;
	onApply: (deltaBytes: number) => Promise<void>;
};

export const AddTrafficDialog: FC<AddTrafficDialogProps> = ({
	target,
	onClose,
	onApply,
}) => {
	const { t, i18n } = useTranslation();
	const isRTL = i18n.dir(i18n.language) === "rtl";
	const [view, setView] = useState<"presets" | "custom">("presets");
	const [amountGb, setAmountGb] = useState("");
	const [busy, setBusy] = useState(false);
	const description = target
		? t(target.kind === "user" ? "addTraffic.toUser" : "addTraffic.toAdmin", {
				name: target.name,
			})
		: "";

	const finish = () => {
		setView("presets");
		setAmountGb("");
		onClose();
	};

	const apply = async (deltaBytes: number) => {
		if (!(deltaBytes > 0) || busy) return;
		setBusy(true);
		try {
			await onApply(deltaBytes);
			finish();
		} catch {
			return;
		} finally {
			setBusy(false);
		}
	};

	return (
		<Dialog
			open={target !== null}
			onOpenChange={(open) => {
				if (!open && !busy) finish();
			}}
		>
			<DialogContent
				dir={isRTL ? "rtl" : "ltr"}
				showCloseButton={false}
				className="flex max-h-[calc(100dvh-2rem)] w-[calc(100vw-1.5rem)] max-w-[420px] flex-col gap-0 overflow-hidden rounded-[20px] border border-panel-border bg-panel-surface p-0 text-panel-text shadow-[0_24px_64px_-12px_rgba(0,0,0,0.48)] sm:w-full sm:max-w-[420px]"
			>
				<DialogHeader className="flex flex-row items-center justify-between gap-3 border-b border-panel-border/70 px-5 py-3.5 text-start">
					<div className="flex min-w-0 items-center gap-2.5">
						<div className="flex size-8 shrink-0 items-center justify-center rounded-[10px] bg-panel-accent/12 text-panel-accent">
							<CirclePlus aria-hidden="true" className="size-4" />
						</div>
						<div className="min-w-0">
							<DialogTitle className="truncate text-[15px] font-bold text-panel-text">
								{t("services.userActions.traffic.add")}
							</DialogTitle>
							<DialogDescription className="truncate text-start text-xs text-panel-text-muted">
								{description}
							</DialogDescription>
						</div>
					</div>
					<Button
						type="button"
						variant="ghost"
						size="icon-sm"
						disabled={busy}
						onClick={finish}
						aria-label={t("close")}
						className="size-8 shrink-0 rounded-[10px] text-panel-text-muted min-[769px]:hover:bg-panel-elevated min-[769px]:hover:text-panel-text max-md:size-11"
					>
						<X aria-hidden="true" className="size-4" />
					</Button>
				</DialogHeader>

				{view === "presets" ? (
					<div className="grid grid-cols-2 gap-2 px-5 py-4 sm:grid-cols-3">
						{TRAFFIC_PRESETS_GB.map((gb) => (
							<Button
								key={gb}
								type="button"
								variant="outline"
								disabled={busy}
								onClick={() => void apply(gb * GB_IN_BYTES)}
								className="h-11 rounded-[12px] border-panel-border/85 bg-panel-elevated/40 text-sm font-semibold text-panel-text rb-tabular tabular-nums min-[769px]:hover:border-panel-accent/55 min-[769px]:hover:bg-panel-accent/10 min-[769px]:hover:text-panel-accent max-md:min-h-11"
							>
								<span dir="ltr" className="inline-block [unicode-bidi:isolate]">
									{PRESET_LABELS[gb]}
								</span>
							</Button>
						))}
						<Button
							type="button"
							variant="outline"
							disabled={busy}
							onClick={() => setView("custom")}
							className="h-11 rounded-[12px] border-panel-border/85 bg-panel-elevated/40 text-sm font-semibold text-panel-text min-[769px]:hover:border-panel-border-strong min-[769px]:hover:bg-panel-elevated max-md:min-h-11"
						>
							{t("addTraffic.custom")}
						</Button>
					</div>
				) : (
					<>
						<div className="flex flex-col gap-2 px-5 py-4">
							<Label htmlFor="add-traffic-amount">
								{t("addTraffic.amount")}
							</Label>
							<DataSizeField
								id="add-traffic-amount"
								valueGb={amountGb}
								onChangeGb={setAmountGb}
								disabled={busy}
							/>
						</div>
						<DialogFooter className="flex flex-row items-center justify-between gap-2 border-t border-panel-border/70 px-5 py-3.5">
							<Button
								type="button"
								variant="outline"
								size="sm"
								disabled={busy}
								onClick={() => setView("presets")}
								className="h-9 rounded-[12px] px-4 text-xs font-semibold max-md:min-h-11 sm:text-sm"
							>
								{t("addTraffic.back")}
							</Button>
							<Button
								type="button"
								size="sm"
								disabled={busy || !(Number(amountGb) > 0)}
								loading={busy}
								onClick={() =>
									void apply(Math.round(Number(amountGb) * GB_IN_BYTES))
								}
								className="h-9 min-w-[86px] rounded-[12px] bg-panel-accent px-5 text-xs font-semibold text-white min-[769px]:hover:bg-panel-accent-hover max-md:min-h-11 sm:text-sm"
							>
								{t("add")}
							</Button>
						</DialogFooter>
					</>
				)}
			</DialogContent>
		</Dialog>
	);
};
