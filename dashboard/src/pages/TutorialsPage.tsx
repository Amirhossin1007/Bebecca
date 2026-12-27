import { PageLoadingSkeleton } from "components/ui";
import useGetUser from "hooks/useGetUser";
import { cn } from "lib/cn";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useTranslation } from "react-i18next";
import { useHref, useSearchParams } from "react-router-dom";
import {
	DEFAULT_STANDARD_TUTORIAL_DOC,
	extractTutorialDocPath,
	getAllowedTutorialDocs,
	getTutorialsUrl,
	isTutorialDocAllowed,
	resolveTutorialDocForAdmin,
} from "utils/tutorials";

type TutorialStatus = "checking" | "available" | "unavailable";

const PANEL_SHELL_MARKER = 'id="root"';

const applyIframeTutorialFilter = (
	doc: Document,
	allowedDocs: Set<string>,
	fallbackUrl: string,
) => {
	const currentPath = extractTutorialDocPath(doc.location.href);
	if (currentPath !== null && !isTutorialDocAllowed(currentPath, allowedDocs)) {
		doc.location.replace(fallbackUrl);
		return;
	}

	const sidebarLinks = Array.from(
		doc.querySelectorAll<HTMLAnchorElement>(
			".hextra-sidebar-container a[href], aside a[href]",
		),
	);
	for (const anchor of sidebarLinks) {
		const path = extractTutorialDocPath(anchor.href);
		if (path === null) continue;
		const item = anchor.closest("li");
		if (!isTutorialDocAllowed(path, allowedDocs)) {
			if (item && !item.querySelector("ul")) {
				item.style.display = "none";
			} else if (item) {
				anchor.setAttribute("data-rb-hidden-doc", "true");
				anchor.style.display = "none";
			}
		} else if (item) {
			item.style.display = "";
			anchor.style.display = "";
			anchor.removeAttribute("data-rb-hidden-doc");
		}
	}

	const nestedItems = Array.from(
		doc.querySelectorAll<HTMLLIElement>(
			".hextra-sidebar-container li, aside li",
		),
	).reverse();
	for (const item of nestedItems) {
		const list = item.querySelector(":scope > div > ul, :scope > ul");
		if (!list) continue;
		const visibleChildren = Array.from(list.children).some(
			(child) => (child as HTMLElement).style.display !== "none",
		);
		const ownAnchor = item.querySelector<HTMLAnchorElement>(
			":scope > a[href], :scope > div > a[href]",
		);
		const ownAllowed =
			ownAnchor && ownAnchor.getAttribute("data-rb-hidden-doc") !== "true"
				? isTutorialDocAllowed(
						extractTutorialDocPath(ownAnchor.href) ?? "",
						allowedDocs,
					)
				: false;
		if (!visibleChildren && !ownAllowed) {
			item.style.display = "none";
		} else {
			item.style.display = "";
		}
	}

	const pagerLinks = doc.querySelectorAll<HTMLAnchorElement>(
		"main nav a[href], .hextra-pager a[href], a[rel='prev'][href], a[rel='next'][href]",
	);
	for (const anchor of pagerLinks) {
		const path = extractTutorialDocPath(anchor.href);
		if (path !== null && !isTutorialDocAllowed(path, allowedDocs)) {
			anchor.style.display = "none";
		}
	}

	const searchResults = doc.querySelectorAll<HTMLAnchorElement>(
		".hextra-search-results a[href]",
	);
	for (const anchor of searchResults) {
		const path = extractTutorialDocPath(anchor.href);
		if (path !== null && !isTutorialDocAllowed(path, allowedDocs)) {
			const container = anchor.closest("li") ?? anchor;
			container.style.display = "none";
		}
	}

	const overviewAnchors = doc.querySelectorAll<HTMLAnchorElement>(
		"nav a[href], header a[href], .hx\\:breadcrumbs a[href], [aria-label='breadcrumb'] a[href]",
	);
	for (const anchor of overviewAnchors) {
		const path = extractTutorialDocPath(anchor.href);
		if (path !== null && !isTutorialDocAllowed(path, allowedDocs)) {
			anchor.setAttribute("href", fallbackUrl);
		}
	}
};

export const TutorialsPage = () => {
	const { t, i18n } = useTranslation();
	const dashboardRoot = useHref("/");
	const [searchParams] = useSearchParams();
	const { userData, getUserIsPending } = useGetUser();
	const [isLoaded, setIsLoaded] = useState(false);
	const [status, setStatus] = useState<TutorialStatus>("checking");
	const iframeRef = useRef<HTMLIFrameElement>(null);
	const observerRef = useRef<MutationObserver | null>(null);
	const borderColor = "border-panel-border!";
	const frameBg = "bg-panel-surface";

	const allowedDocs = useMemo(
		() => (getUserIsPending ? null : getAllowedTutorialDocs(userData)),
		[getUserIsPending, userData],
	);
	const resolvedDoc = resolveTutorialDocForAdmin(
		searchParams.get("doc") || "",
		allowedDocs,
	);
	const fallbackUrl = getTutorialsUrl(
		dashboardRoot,
		i18n.language,
		DEFAULT_STANDARD_TUTORIAL_DOC,
	);
	const frameSrc = getTutorialsUrl(dashboardRoot, i18n.language, resolvedDoc);

	const syncIframeFilter = useCallback(() => {
		observerRef.current?.disconnect();
		observerRef.current = null;
		if (!allowedDocs) return;
		const iframeDoc = iframeRef.current?.contentDocument;
		if (!iframeDoc) return;
		applyIframeTutorialFilter(iframeDoc, allowedDocs, fallbackUrl);
		const observer = new MutationObserver(() => {
			applyIframeTutorialFilter(iframeDoc, allowedDocs, fallbackUrl);
		});
		observer.observe(iframeDoc.body, { childList: true, subtree: true });
		observerRef.current = observer;
	}, [allowedDocs, fallbackUrl]);

	useEffect(() => {
		return () => {
			observerRef.current?.disconnect();
			observerRef.current = null;
		};
	}, []);

	useEffect(() => {
		if (getUserIsPending) return;
		let cancelled = false;
		setStatus("checking");
		setIsLoaded(false);
		fetch(frameSrc, { cache: "no-store" })
			.then(async (response) => {
				if (cancelled) return;
				const body = response.ok ? await response.text() : "";
				setStatus(
					response.ok && !body.includes(PANEL_SHELL_MARKER)
						? "available"
						: "unavailable",
				);
			})
			.catch(() => {
				if (!cancelled) setStatus("unavailable");
			});
		return () => {
			cancelled = true;
		};
	}, [frameSrc, getUserIsPending]);

	if (getUserIsPending || status === "checking") {
		return <PageLoadingSkeleton variant="frame" />;
	}

	if (status === "unavailable") {
		return (
			<div
				className={cn(
					"flex flex-col items-start gap-4 border rounded-md p-4 md:p-6",
					borderColor,
					frameBg,
				)}
			>
				<h2 className="font-heading font-bold text-[1.25rem] leading-[1.2]">
					{t("tutorials.unavailableTitle")}
				</h2>
				<p className="text-panel-text-muted">
					{t("tutorials.unavailableDescription")}
				</p>
			</div>
		);
	}

	return (
		<div
			className={cn(
				"border rounded-md overflow-hidden relative h-[calc(100dvh_-_172px)] md:h-[calc(100dvh_-_96px)] min-h-[420px] md:min-h-[560px]",
				borderColor,
				frameBg,
			)}
		>
			{!isLoaded ? (
				<div className="absolute inset-0">
					<PageLoadingSkeleton variant="frame" syncShell={false} />
				</div>
			) : null}
			<iframe
				ref={iframeRef}
				title={t("tutorials.menu")}
				src={frameSrc}
				onLoad={() => {
					syncIframeFilter();
					setIsLoaded(true);
				}}
				className={cn(
					"w-full h-full border-0",
					frameBg,
					isLoaded ? "opacity-100" : "opacity-0",
				)}
			/>
		</div>
	);
};
