import { type Admin, AdminRole, AdminSection } from "types/Admin";

export const normalizeTutorialLang = (lang?: string | null) =>
	(lang || "en").toLowerCase().startsWith("fa") ? "fa" : "en";

const normalizeDashboardRoot = (root: string) => {
	const normalized = root.replace(/\/+$/, "");
	return normalized === "/" ? "" : normalized;
};

const tutorialContentPath = "tutorial-content";

export const DEFAULT_STANDARD_TUTORIAL_DOC = "users/";

const BASE_STANDARD_TUTORIAL_DOCS = [
	"dashboard",
	"users",
	"users/create-user",
	"users/search-users",
	"users/renew-user",
	"users/on-hold",
	"users/bulk-actions",
	"users/single-config",
	"users/subscription-page",
	"account",
	"account/notifications",
	"admin/my-account",
	"reference/statuses",
	"reference/faq",
	"reference/glossary",
] as const;

export const normalizeTutorialDocPath = (doc = "") =>
	doc
		.split("#")[0]
		.split("?")[0]
		.replace(/^\/+|\/+$/g, "")
		.replace(/\/index\.html$/i, "")
		.toLowerCase();

export const extractTutorialDocPath = (href: string): string | null => {
	try {
		const url = new URL(href, window.location.origin);
		const match = url.pathname.match(
			/\/tutorial-content\/(?:fa\/)?docs\/?(.*)$/i,
		);
		if (!match) return null;
		return normalizeTutorialDocPath(match[1] ?? "");
	} catch {
		return null;
	}
};

export const isPrivilegedTutorialAdmin = (role?: AdminRole | string | null) =>
	role === AdminRole.FullAccess || role === AdminRole.Sudo;

export const getAllowedTutorialDocs = (
	userData?: Pick<Admin, "role" | "permissions"> | null,
): Set<string> | null => {
	if (!userData || isPrivilegedTutorialAdmin(userData.role)) {
		return null;
	}

	const allowed = new Set<string>(BASE_STANDARD_TUTORIAL_DOCS);
	const sections = userData.permissions?.sections;
	const self = userData.permissions?.self_permissions;

	if (self?.self_myhosts) {
		allowed.add("admin/myhosts");
	}
	if (self?.self_placeholders) {
		allowed.add("admin/subscription-placeholders");
	}
	if (self?.self_api_keys) {
		allowed.add("admin/api-docs");
		allowed.add("admin/api-recipes");
	}
	if (sections?.[AdminSection.Usage]) {
		allowed.add("admin/usage");
	}
	if (sections?.[AdminSection.Services]) {
		allowed.add("admin/services");
	}
	if (sections?.[AdminSection.Nodes]) {
		allowed.add("admin/nodes");
	}
	if (sections?.[AdminSection.Hosts]) {
		allowed.add("admin/hosts");
		allowed.add("admin/inbounds");
	}
	if (sections?.[AdminSection.Admins]) {
		allowed.add("admin/admins");
		allowed.add("admin/roles");
	}
	if (userData.role === AdminRole.Reseller) {
		allowed.add("admin/resellers");
		allowed.add("admin/wallet");
	}

	return allowed;
};

export const isTutorialDocAllowed = (
	docPath: string,
	allowedDocs: Set<string> | null,
) => {
	if (allowedDocs === null) return true;
	const normalized = normalizeTutorialDocPath(docPath);
	return normalized.length > 0 && allowedDocs.has(normalized);
};

export const resolveTutorialDocForAdmin = (
	requestedDoc: string,
	allowedDocs: Set<string> | null,
) => {
	const normalized = normalizeTutorialDocPath(requestedDoc);
	if (allowedDocs === null) return requestedDoc;
	if (normalized && allowedDocs.has(normalized)) return `${normalized}/`;
	return DEFAULT_STANDARD_TUTORIAL_DOC;
};

export const getTutorialsUrl = (
	dashboardRoot: string,
	lang?: string | null,
	page = "",
) => {
	const root = normalizeDashboardRoot(dashboardRoot);
	const locale = normalizeTutorialLang(lang) === "fa" ? "fa/" : "";
	return `${root}/${tutorialContentPath}/${locale}docs/${page.replace(/^\/+/, "")}`;
};

export const getTutorialManifestUrl = (dashboardRoot: string) =>
	`${normalizeDashboardRoot(dashboardRoot)}/${tutorialContentPath}/manifest.json`;

export const getTutorialSeenKey = (lang?: string | null) =>
	`rb-tutorials-seen-${normalizeTutorialLang(lang)}`;
