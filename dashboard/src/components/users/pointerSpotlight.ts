import type { MouseEvent as ReactMouseEvent } from "react";

let pointerMedia: MediaQueryList | null = null;
let pointerMediaFine = false;

const syncPointerMedia = () => {
	pointerMediaFine = Boolean(pointerMedia?.matches);
};

export const canUsePointerHover = () => {
	if (typeof window === "undefined" || window.innerWidth <= 768) {
		return false;
	}
	if (!pointerMedia && typeof window.matchMedia === "function") {
		pointerMedia = window.matchMedia("(hover: hover) and (pointer: fine)");
		syncPointerMedia();
		pointerMedia.addEventListener?.("change", syncPointerMedia);
	}
	return pointerMediaFine;
};

const pendingFrames = new WeakMap<HTMLElement, number>();

const cancelPendingSpotlight = (element: HTMLElement) => {
	const frameId = pendingFrames.get(element);
	if (frameId !== undefined) {
		window.cancelAnimationFrame(frameId);
		pendingFrames.delete(element);
	}
};

export const updatePointerSpotlight = (
	element: HTMLElement,
	clientX: number,
	clientY: number,
) => {
	if (!canUsePointerHover()) return;
	cancelPendingSpotlight(element);
	const frameId = window.requestAnimationFrame(() => {
		pendingFrames.delete(element);
		const rect = element.getBoundingClientRect();
		element.style.setProperty("--mouse-x", `${clientX - rect.left}px`);
		element.style.setProperty("--mouse-y", `${clientY - rect.top}px`);
		element.style.setProperty("--mouse-opacity", "1");
	});
	pendingFrames.set(element, frameId);
};

export const resetPointerSpotlight = (element: HTMLElement) => {
	cancelPendingSpotlight(element);
	if (typeof window === "undefined" || window.innerWidth <= 768) return;
	element.style.setProperty("--mouse-opacity", "0");
};

export const handleSpotlightMove = (event: ReactMouseEvent<HTMLElement>) => {
	updatePointerSpotlight(event.currentTarget, event.clientX, event.clientY);
};

export const handleSpotlightLeave = (event: ReactMouseEvent<HTMLElement>) => {
	resetPointerSpotlight(event.currentTarget);
};

export const bindPointerSpotlight = (element: HTMLElement) => {
	const onMove = (event: MouseEvent) =>
		updatePointerSpotlight(element, event.clientX, event.clientY);
	const onLeave = () => resetPointerSpotlight(element);
	element.addEventListener("mousemove", onMove, { passive: true });
	element.addEventListener("mouseleave", onLeave, { passive: true });
	return () => {
		cancelPendingSpotlight(element);
		element.removeEventListener("mousemove", onMove);
		element.removeEventListener("mouseleave", onLeave);
	};
};

export const bindTableRowSpotlight = (
	container: HTMLElement,
	rowSelector = "tr.rb-spotlight-row",
) => {
	let activeRow: HTMLElement | null = null;
	let frameId: number | null = null;
	let lastX = 0;
	let lastY = 0;

	const flush = () => {
		frameId = null;
		if (!activeRow || !canUsePointerHover()) return;
		const rect = activeRow.getBoundingClientRect();
		activeRow.style.setProperty("--mouse-x", `${lastX - rect.left}px`);
		activeRow.style.setProperty("--mouse-y", `${lastY - rect.top}px`);
		activeRow.style.setProperty("--mouse-opacity", "1");
	};

	const clearRow = () => {
		if (frameId !== null) {
			window.cancelAnimationFrame(frameId);
			frameId = null;
		}
		if (activeRow) {
			activeRow.style.setProperty("--mouse-opacity", "0");
			activeRow = null;
		}
	};

	const onMove = (event: MouseEvent) => {
		if (!canUsePointerHover()) return;
		const target = event.target as HTMLElement | null;
		const row = target?.closest<HTMLElement>(rowSelector) ?? null;
		if (row !== activeRow) {
			if (activeRow) activeRow.style.setProperty("--mouse-opacity", "0");
			activeRow = row;
		}
		if (!activeRow) return;
		lastX = event.clientX;
		lastY = event.clientY;
		if (frameId === null) {
			frameId = window.requestAnimationFrame(flush);
		}
	};

	container.addEventListener("mousemove", onMove, { passive: true });
	container.addEventListener("mouseleave", clearRow, { passive: true });
	return () => {
		clearRow();
		container.removeEventListener("mousemove", onMove);
		container.removeEventListener("mouseleave", clearRow);
	};
};

export const spotlightRef = (element: HTMLElement | null) => {
	if (!element || typeof window === "undefined") return undefined;
	return bindPointerSpotlight(element);
};
