import { zodResolver } from "@hookform/resolvers/zod";
import { toast } from "components/ui/sonner";
import { getApiErrorMessage } from "components/users/apiError";
import { useDashboard } from "contexts/DashboardContext";
import { useServicesStore } from "contexts/ServicesContext";
import useGetUser from "hooks/useGetUser";
import { type SubmitStatus, useSubmitTimers } from "hooks/useSubmitTimers";
import { useEffect, useMemo, useRef, useState } from "react";
import { type Resolver, useForm, useWatch } from "react-hook-form";
import { useTranslation } from "react-i18next";
import { useEffectiveDefaults } from "service/defaults";
import { useInvalidateLabels, useTags } from "service/labels";
import {
	AdminRole,
	AdminTrafficLimitMode,
	UserPermissionToggle,
} from "types/Admin";
import type { UserListItem } from "types/User";
import {
	canDeleteUserByTrafficCap,
	canViewUserTraffic,
	getAdminTrafficScope,
	isUserManagementLocked,
} from "utils/adminTraffic";
import { relativeExpiryDate } from "utils/dateFormatter";
import { formatBytes } from "utils/formatByte";
import {
	formatLocalizedDuration,
	isPersianLanguage,
} from "utils/userFormatting";
import {
	BYTES_PER_GB,
	convertDaysToSecondsFromNow,
	formatUserToForm,
	getDefaultUserFormValues,
	parseDecimalInput,
	SUCCESS_CLOSE_DELAY_MS,
} from "./userDialog.helpers";
import { buildUserDialogSchema } from "./userDialog.schema";
import {
	buildCreateUserPayload,
	buildEditUserPayload,
	validateUserDialogLimits,
} from "./userDialog.submit";
import type { FormType, TabValue } from "./userDialog.types";
import { useUserDialogAutoRenew } from "./useUserDialogAutoRenew";
import { useUserDialogLinks } from "./useUserDialogLinks";

export const useUserDialogForm = () => {
	const editingUser = useDashboard((state) => state.editingUser);
	const cloningUser = useDashboard((state) => state.cloningUser);
	const isCreatingNewUser = useDashboard((state) => state.isCreatingNewUser);
	const onCreateUser = useDashboard((state) => state.onCreateUser);
	const editUser = useDashboard((state) => state.editUser);
	const deleteUser = useDashboard((state) => state.deleteUser);
	const onEditingUser = useDashboard((state) => state.onEditingUser);
	const createUserWithService = useDashboard(
		(state) => state.createUserWithService,
	);
	const usersLimit = useDashboard((state) => state.users.users_limit ?? null);
	const activeUsersCount = useDashboard(
		(state) => state.users.active_total ?? null,
	);
	const isUserLimitReached = useDashboard((state) => state.isUserLimitReached);
	const [tab, setTab] = useState<TabValue>("details");

	const { t, i18n } = useTranslation();
	const isRTL = i18n.dir(i18n.language) === "rtl";
	const { userData, getUserIsSuccess } = useGetUser();

	const isEditing = !!editingUser;
	const isOpen = isCreatingNewUser || isEditing;
	const limitReached = isUserLimitReached && !isEditing;

	const [initialValues] = useState<FormType>(() => {
		if (editingUser) return formatUserToForm(editingUser);
		if (cloningUser) {
			return {
				...formatUserToForm(cloningUser),
				username: "",
				credential_key: null,
				manual_key_entry: false,
				status: cloningUser.status === "on_hold" ? "on_hold" : "active",
			};
		}
		return getDefaultUserFormValues();
	});
	const [submitStatus, setSubmitStatus] = useState<SubmitStatus>("idle");
	const [loading, setLoading] = useState(false);
	const [deleteLoading, setDeleteLoading] = useState(false);
	const [error, setError] = useState<string | null>(null);
	const [randomUsernameLoading, setRandomUsernameLoading] = useState(false);
	const [otherInfoOpen, setOtherInfoOpen] = useState(false);
	const [autoRenewOpen, setAutoRenewOpen] = useState(false);

	const {
		closeTimerRef: successCloseTimerRef,
		clearSubmitTimers,
		showSubmitError,
	} = useSubmitTimers(setSubmitStatus);
	const syncedUserRef = useRef(editingUser);
	const bodyRef = useRef<HTMLDivElement>(null);

	const scrollBodyToEnd = () => {
		window.requestAnimationFrame(() =>
			bodyRef.current?.scrollTo({
				top: bodyRef.current.scrollHeight,
				behavior: "smooth",
			}),
		);
	};

	const formSchema = useMemo(
		() => buildUserDialogSchema(isEditing, t),
		[isEditing, t],
	);
	const { data: knownUserTags = [] } = useTags("user");
	const invalidateLabels = useInvalidateLabels();

	const form = useForm<FormType>({
		defaultValues: initialValues,
		resolver: zodResolver(
			formSchema as unknown as Parameters<typeof zodResolver>[0],
		) as unknown as Resolver<FormType>,
		mode: "onChange",
		reValidateMode: "onChange",
	});

	const manualKeyEntryEnabled = useWatch({
		control: form.control,
		name: "manual_key_entry",
	});
	const usernameValue = useWatch({ control: form.control, name: "username" });
	const [dataLimit, userStatus, expireValue] = useWatch({
		control: form.control,
		name: ["data_limit", "status", "expire"],
	});
	const isOnHold = userStatus === "on_hold";
	const hasExistingKey = Boolean(editingUser?.credential_key);

	const hasPrivilegedRole = Boolean(
		getUserIsSuccess &&
			(userData.role === AdminRole.Sudo ||
				userData.role === AdminRole.FullAccess),
	);
	const hasFullAccess = Boolean(
		getUserIsSuccess && userData.role === AdminRole.FullAccess,
	);
	const canSetCustomKey =
		hasPrivilegedRole ||
		Boolean(userData.permissions?.users?.[UserPermissionToggle.AllowCustomKey]);
	const canDeleteUsers =
		hasFullAccess ||
		Boolean(userData.permissions?.users?.[UserPermissionToggle.Delete]);
	const canResetUsage =
		hasFullAccess ||
		Boolean(userData.permissions?.users?.[UserPermissionToggle.ResetUsage]);
	const canConfigurePeriodicUsageReset =
		hasFullAccess ||
		Boolean(
			userData.permissions?.users?.[UserPermissionToggle.PeriodicUsageReset],
		);
	const canRevokeSubscription =
		hasFullAccess ||
		Boolean(userData.permissions?.users?.[UserPermissionToggle.Revoke]);
	const speedLimitEditable =
		userData.user_speed_limit_enabled !== false &&
		(userData.role === AdminRole.FullAccess ||
			Boolean(
				userData.permissions?.users?.[UserPermissionToggle.ManageSpeedLimit],
			));
	const ipLimitEditable =
		userData.role === AdminRole.FullAccess ||
		Boolean(userData.permissions?.users?.[UserPermissionToggle.ManageIPLimit]);
	const canViewTraffic = canViewUserTraffic(
		userData,
		editingUser?.service_id ?? null,
	);

	const rawServices = useServicesStore((state) => state.serviceOptions);
	const services = Array.isArray(rawServices) ? rawServices : [];
	const servicesLoading = useServicesStore((state) => state.isOptionsLoading);
	const [selectedServiceId, setSelectedServiceId] = useState<number | null>(
		editingUser?.service_id ?? null,
	);
	const selectedService =
		services.find((service) => service.id === selectedServiceId) ?? null;
	const nonSudoSingleService = !hasPrivilegedRole && services.length === 1;
	const effectiveServiceId = isEditing
		? (editingUser?.service_id ?? null)
		: (selectedServiceId ??
			(nonSudoSingleService ? (services[0]?.id ?? null) : null));
	const userManagementLocked = isUserManagementLocked(
		userData,
		effectiveServiceId,
	);
	const requiresServiceScope = Boolean(
		userData.use_service_traffic_limits && !hasPrivilegedRole,
	);
	const canDeleteUsersVisible =
		canDeleteUsers && canDeleteUserByTrafficCap(userData, editingUser);
	const canResetUsageVisible =
		canResetUsage && canViewTraffic && !userManagementLocked;
	const canRevokeSubscriptionVisible =
		canRevokeSubscription && !userManagementLocked;
	const currentTrafficScope = getAdminTrafficScope(
		userData,
		effectiveServiceId,
	);
	const isCreatedTrafficScope = Boolean(
		currentTrafficScope?.traffic_limit_mode ===
			AdminTrafficLimitMode.CreatedTraffic && !hasPrivilegedRole,
	);
	const isServiceManagedUser = Boolean(editingUser?.service_id);
	const showServiceSelector = hasPrivilegedRole || services.length !== 1;

	const autoRenew = useUserDialogAutoRenew({
		initialValues,
		form,
		setAutoRenewOpen,
		setError,
		scrollBodyToEnd,
	});

	const linksState = useUserDialogLinks(editingUser ?? null);

	const expireHelperText = useMemo(() => {
		if (!expireValue) return null;
		const lang = i18n.resolvedLanguage || i18n.language || "en";
		if (isPersianLanguage(lang)) {
			const nowSec = Math.floor(Date.now() / 1000);
			const diff = expireValue - nowSec;
			const status = diff > 0 ? "expires" : "expired";
			return t(status, {
				time: formatLocalizedDuration(Math.abs(diff), lang, 2),
			});
		}
		const { status, time } = relativeExpiryDate(expireValue);
		return t(status, { time });
	}, [expireValue, i18n.language, i18n.resolvedLanguage, t]);

	const remainingDataInfo = useMemo(() => {
		if (!isEditing || !editingUser || !canViewTraffic) return null;
		const parsedLimit = parseDecimalInput(dataLimit);
		if (!parsedLimit || !Number.isFinite(parsedLimit) || parsedLimit <= 0) {
			return t("userDialog.remainingDataUnlimited");
		}
		const remainingBytes = Math.max(
			parsedLimit * BYTES_PER_GB - (editingUser.used_traffic ?? 0),
			0,
		);
		return remainingBytes <= 0
			? t("userDialog.remainingDataLimited")
			: formatBytes(remainingBytes, 2);
	}, [canViewTraffic, isEditing, editingUser, dataLimit, t]);

	const statusNotice = useMemo(() => {
		if (!isEditing) return null;
		switch (userStatus) {
			case "limited":
				return t("userDialog.statusNoticeLimited");
			case "expired":
				return t("userDialog.statusNoticeExpired");
			case "on_hold":
				return t("userDialog.statusNoticeOnHold");
			case "disabled":
				return t("userDialog.statusNoticeDisabled");
			default:
				return null;
		}
	}, [isEditing, userStatus, t]);

	const quickExpiryOptions = [
		{ label: t("userDialog.quickSelectOneMonth"), amount: 1, unit: "month" },
		{ label: t("userDialog.quickSelectThreeMonths"), amount: 3, unit: "month" },
		{ label: t("userDialog.quickSelectOneYear"), amount: 1, unit: "year" },
	] as const;

	useEffect(() => {
		if (isOpen)
			useServicesStore.getState().fetchServiceOptions({ limit: 1000 });
	}, [isOpen]);

	const { data: effectiveDefaults } = useEffectiveDefaults(
		isCreatingNewUser && !isEditing,
	);
	const defaultsAppliedRef = useRef(false);
	const defaultServiceAppliedRef = useRef(false);

	useEffect(() => {
		if (!isOpen) {
			defaultsAppliedRef.current = false;
			defaultServiceAppliedRef.current = false;
		}
	}, [isOpen]);

	useEffect(() => {
		const defaults = effectiveDefaults?.users;
		if (
			isEditing ||
			cloningUser ||
			!isOpen ||
			!defaults ||
			defaultsAppliedRef.current
		)
			return;
		defaultsAppliedRef.current = true;
		const untouched = (name: keyof FormType) => {
			const current = form.getValues(name);
			return (
				current === null ||
				current === undefined ||
				current === "" ||
				(Array.isArray(current) && current.length === 0)
			);
		};
		const apply = <K extends keyof FormType>(name: K, value: FormType[K]) => {
			if (untouched(name)) {
				form.setValue(name, value as never, { shouldDirty: false });
			}
		};
		if (defaults.generate_username && untouched("username")) {
			const characters =
				"ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";
			let result = "";
			for (let counter = 0; counter < 6; counter += 1) {
				result += characters.charAt(
					Math.floor(Math.random() * characters.length),
				);
			}
			form.setValue("username", result, { shouldDirty: false });
		}
		if (defaults.status === "on_hold") {
			form.setValue("status", "on_hold", { shouldDirty: false });
			if (defaults.on_hold_expire_days) {
				apply("on_hold_expire_duration", defaults.on_hold_expire_days);
			}
		} else if (defaults.expire_days) {
			apply("expire", convertDaysToSecondsFromNow(defaults.expire_days));
		}
		if (defaults.data_limit_gb) apply("data_limit", defaults.data_limit_gb);
		if (defaults.data_limit_reset_strategy) {
			form.setValue(
				"data_limit_reset_strategy",
				defaults.data_limit_reset_strategy as FormType["data_limit_reset_strategy"],
				{ shouldDirty: false },
			);
		}
		if (defaults.ip_limit) apply("ip_limit", defaults.ip_limit);
		if (defaults.speed_limit_mbps) {
			apply("speed_limit", defaults.speed_limit_mbps);
		}
		if (defaults.flow) apply("flow", defaults.flow);
		if (defaults.note) apply("note", defaults.note);
		if (defaults.group_id) apply("group_id", defaults.group_id);
		if (defaults.tags?.length) apply("tags", defaults.tags);
		void form.trigger();
	}, [effectiveDefaults, isEditing, isOpen, form, cloningUser]);

	useEffect(() => {
		const wanted = effectiveDefaults?.users?.service_id;
		if (
			isEditing ||
			!isOpen ||
			!wanted ||
			defaultServiceAppliedRef.current ||
			services.length === 0
		) {
			return;
		}
		defaultServiceAppliedRef.current = true;
		if (services.some((service) => service.id === wanted)) {
			setSelectedServiceId(wanted);
		}
	}, [effectiveDefaults, isEditing, isOpen, services]);

	useEffect(() => {
		if (isEditing) {
			setSelectedServiceId(editingUser?.service_id ?? services[0]?.id ?? null);
			return;
		}
		if (!hasPrivilegedRole && services[0]) {
			setSelectedServiceId((current) => current ?? services[0].id);
		}
	}, [isEditing, editingUser, services, hasPrivilegedRole]);

	const syncEditingUser = autoRenew.syncFromFormValues;
	useEffect(() => {
		if (
			!editingUser ||
			editingUser === syncedUserRef.current ||
			typeof editingUser.username !== "string"
		) {
			return;
		}
		syncedUserRef.current = editingUser;
		const next = formatUserToForm(editingUser);
		form.reset(next);
		syncEditingUser(next);
		setSelectedServiceId(editingUser.service_id ?? null);
	}, [editingUser, form, syncEditingUser]);

	useEffect(() => {
		if (!canSetCustomKey) {
			form.setValue("manual_key_entry", false, { shouldDirty: true });
			form.setValue("credential_key", null, { shouldDirty: true });
		}
	}, [canSetCustomKey, form]);

	const onClose = () => {
		clearSubmitTimers();
		setError(null);
		setTab("details");
		onCreateUser(false);
		onEditingUser(null);
	};

	const applyApiError = (err: unknown) => {
		const response = (
			err as { response?: { status?: number; _data?: { detail?: unknown } } }
		)?.response;
		if (response?.status === 409 || response?.status === 400) {
			setError(response._data?.detail as string);
		}
		if (
			response?.status === 422 &&
			response._data?.detail &&
			typeof response._data.detail === "object"
		) {
			Object.entries(response._data.detail as Record<string, string>).forEach(
				([key, message]) => {
					setError(message);
					form.setError(
						key as "username" | "data_limit" | "expire" | "service_id",
						{ type: "custom", message },
					);
				},
			);
		}
		setLoading(false);
		showSubmitError();
	};

	const submit = (values: FormType) => {
		if (submitStatus !== "idle") return;
		setLoading(true);
		setSubmitStatus("loading");
		setError(null);

		const failSubmit = (message?: string) => {
			if (message) setError(message);
			setLoading(false);
			showSubmitError();
		};

		if (
			!isEditing &&
			usersLimit &&
			usersLimit > 0 &&
			activeUsersCount !== null &&
			activeUsersCount >= usersLimit
		) {
			failSubmit(
				t("userDialog.usersLimitReached", {
					active: activeUsersCount,
					limit: usersLimit,
				}),
			);
			return;
		}
		if (limitReached || userManagementLocked) {
			failSubmit();
			return;
		}

		const limitFailure = validateUserDialogLimits({
			values,
			userData,
			hasFullAccess,
			isCreatedTrafficScope,
			isEditing,
			editingUser: editingUser ?? null,
			t,
		});
		if (limitFailure) {
			form.setError(limitFailure.field, {
				type: "manual",
				message: limitFailure.message,
			});
			failSubmit(limitFailure.message);
			return;
		}

		if (!isEditing) {
			const createServiceId = hasPrivilegedRole
				? selectedServiceId
				: (selectedServiceId ??
					(nonSudoSingleService ? (services[0]?.id ?? null) : null));
			if (!createServiceId) {
				failSubmit(t("userDialog.selectService"));
				return;
			}

			const serviceBody = buildCreateUserPayload(
				values,
				createServiceId,
				canSetCustomKey,
			);
			createUserWithService(serviceBody)
				.then(() => {
					void invalidateLabels();
					setSubmitStatus("success");
					const qrUserPromise = linksState.fetchUserForQr(values.username);
					toast.success(
						t("userDialog.userCreated", { username: values.username }),
						{ duration: 3000 },
					);
					successCloseTimerRef.current = window.setTimeout(() => {
						onClose();
						successCloseTimerRef.current = null;
						qrUserPromise.then((qrUser) => {
							window.setTimeout(() => linksState.openUserQrDialog(qrUser), 0);
						});
					}, SUCCESS_CLOSE_DELAY_MS);
				})
				.catch(applyApiError);
			return;
		}

		if (!selectedServiceId) {
			failSubmit(t("userDialog.selectService"));
			return;
		}

		const body = buildEditUserPayload(values, {
			selectedServiceId,
			editingUser: editingUser ?? null,
			canConfigurePeriodicUsageReset,
			canSetCustomKey,
			requiresServiceScope,
		});

		if (!editingUser) return;
		editUser(editingUser.id, body)
			.then(() => {
				void invalidateLabels();
				setSubmitStatus("success");
				toast.success(
					t("userDialog.userEdited", { username: values.username }),
					{ duration: 3000 },
				);
				successCloseTimerRef.current = window.setTimeout(() => {
					onClose();
					successCloseTimerRef.current = null;
				}, SUCCESS_CLOSE_DELAY_MS);
			})
			.catch(applyApiError);
	};

	const handleResetUsage = () => {
		if (!canResetUsageVisible) return;
		useDashboard.setState({
			resetUsageUser: (editingUser as unknown as UserListItem) ?? null,
		});
	};

	const handleRevokeSubscription = () => {
		if (!canRevokeSubscriptionVisible) return;
		useDashboard.setState({
			revokeSubscriptionUser: (editingUser as unknown as UserListItem) ?? null,
		});
	};

	const handleDeleteUser = async () => {
		if (!canDeleteUsersVisible || !editingUser) return;
		setDeleteLoading(true);
		setError(null);
		try {
			await deleteUser(editingUser as unknown as UserListItem);
			toast.success(
				t("deleteUser.deleteSuccess", { username: editingUser.username }),
				{ duration: 3000 },
			);
			onClose();
		} catch (err) {
			const message = getApiErrorMessage(err, t("error"));
			setError(message);
			toast.error(message, { duration: 3000 });
		} finally {
			setDeleteLoading(false);
		}
	};

	const createRandomUsername = () => {
		setRandomUsernameLoading(true);
		const characters =
			"ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789";
		let result = "";
		for (let counter = 0; counter < 6; counter += 1) {
			result += characters.charAt(
				Math.floor(Math.random() * characters.length),
			);
		}
		form.setValue("username", result, {
			shouldDirty: true,
			shouldValidate: true,
		});
		form.trigger("username");
		window.setTimeout(() => setRandomUsernameLoading(false), 350);
	};

	const disabled = loading || limitReached || userManagementLocked;
	const serviceSelectionDisabled =
		disabled || (isEditing && requiresServiceScope);
	const submitDisabled = disabled || !form.formState.isValid;
	const title = isEditing
		? `${t("userDialog.editUserTitle")}${editingUser?.username ? ` ${editingUser.username}` : ""}`
		: t("createNewUser");
	const dataLimitSet = Boolean(dataLimit && Number(dataLimit) > 0);

	const toggleOnHold = () => {
		if (isOnHold) {
			form.setValue("status", "active", { shouldDirty: true });
			form.setValue("on_hold_expire_duration", null, { shouldDirty: true });
		} else {
			form.setValue("status", "on_hold", { shouldDirty: true });
			form.setValue("expire", null, { shouldDirty: true });
		}
	};

	return {
		editingUser,
		isCreatingNewUser,
		isOpen,
		isEditing,
		isRTL,
		loading,
		deleteLoading,
		submitStatus,
		submitDisabled,
		disabled,
		serviceSelectionDisabled,
		limitReached,
		usersLimit,
		activeUsersCount,
		title,
		hasPrivilegedRole,
		canViewTraffic,
		canDeleteUsersVisible,
		canResetUsageVisible,
		canRevokeSubscriptionVisible,
		form,
		submit,
		onClose,
		bodyRef,
		scrollBodyToEnd,
		statusNotice,
		isServiceManagedUser,
		userManagementLocked,
		showServiceSelector,
		servicesLoading,
		services,
		selectedServiceId,
		selectedService,
		setSelectedServiceId,
		usernameValue,
		randomUsernameLoading,
		createRandomUsername,
		userStatus,
		ipLimitEditable,
		speedLimitEditable,
		remainingDataInfo,
		dataLimitSet,
		isOnHold,
		expireHelperText,
		quickExpiryOptions,
		toggleOnHold,
		canConfigurePeriodicUsageReset,
		hasExistingKey,
		canSetCustomKey,
		manualKeyEntryEnabled,
		autoRenewOpen,
		setAutoRenewOpen,
		otherInfoOpen,
		setOtherInfoOpen,
		knownUserTags: knownUserTags.map((item) => item.tag),
		error,
		handleDeleteUser,
		handleResetUsage,
		handleRevokeSubscription,
		tab,
		handleTabChange: (value: string) => setTab(value as TabValue),
		...autoRenew,
		...linksState,
	};
};
