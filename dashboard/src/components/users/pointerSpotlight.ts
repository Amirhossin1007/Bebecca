import type { MouseEvent as ReactMouseEvent } from "react";

export const canUsePointerHover = () =>
	typeof window !== "undefined" &&
	window.innerWidth > 768 &&
	Boolean(window.matchMedia?.("(hover: hover) and (pointer: fine)").matches);

export const updatePointerSpotlight = (
	element: HTMLElement,
	clientX: number,
	clientY: number,
) => {
	if (!canUsePointerHover()) return;
	const rect = element.getBoundingClientRect();
	element.style.setProperty("--mouse-x", `${clientX - rect.left}px`);
	element.style.setProperty("--mouse-y", `${clientY - rect.top}px`);
	element.style.setProperty("--mouse-opacity", "1");
};

export const resetPointerSpotlight = (element: HTMLElement) => {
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
		element.removeEventListener("mousemove", onMove);
		element.removeEventListener("mouseleave", onLeave);
	};
};

export const spotlightRef = (element: HTMLElement | null) => {
	if (!element || typeof window === "undefined") return undefined;
	return bindPointerSpotlight(element);
};
