import type { TFunction } from "i18next";
import { UserPermissionToggle } from "types/Admin";
import type {
	NextPlan,
	User,
	UserApi,
	UserCreate,
	UserCreateWithService,
} from "types/User";
import { formatBytes } from "utils/formatByte";
import { BYTES_PER_GB, gigabytesToBytes } from "./userDialog.helpers";
import type { FormType } from "./userDialog.types";

type ValidateUserLimitsOptions = {
	values: FormType;
	userData: UserApi;
	hasFullAccess: boolean;
	isCreatedTrafficScope: boolean;
	isEditing: boolean;
	editingUser: User | null;
	t: TFunction;
};

type ValidationFailure = {
	field: "data_limit" | "next_plan_data_limit";
	message: string;
};

export const validateUserDialogLimits = ({
	values,
	userData,
	hasFullAccess,
	isCreatedTrafficScope,
	isEditing,
	editingUser,
	t,
}: ValidateUserLimitsOptions): ValidationFailure | null => {
	const { data_limit, next_plan_enabled, next_plan_data_limit } = values;
	const maxDataLimitPerUser =
		userData?.permissions?.users?.max_data_limit_per_user;
	const minDataLimitPerUser =
		userData?.permissions?.users?.min_data_limit_per_user;
	const allowUnlimitedData =
		hasFullAccess ||
		Boolean(
			userData?.permissions?.users?.[UserPermissionToggle.AllowUnlimitedData],
		);
	const dataLimitBytes = data_limit || 0;

	if (isCreatedTrafficScope && dataLimitBytes <= 0) {
		return {
			field: "data_limit",
			message: t("userDialog.createdTrafficUnlimitedNotAllowed"),
		};
	}

	if (isCreatedTrafficScope && isEditing && editingUser) {
		const usedTraffic = Math.max(0, editingUser.used_traffic ?? 0);
		if (dataLimitBytes > 0 && dataLimitBytes < usedTraffic) {
			return {
				field: "data_limit",
				message: t("userDialog.dataLimitBelowUsedTraffic", {
					used: formatBytes(usedTraffic, 2),
				}),
			};
		}
	}

	if (maxDataLimitPerUser !== null && maxDataLimitPerUser !== undefined) {
		if (dataLimitBytes === 0 && !allowUnlimitedData) {
			return {
				field: "data_limit",
				message: t("userDialog.unlimitedNotAllowed", {
					max: (maxDataLimitPerUser / BYTES_PER_GB).toFixed(2),
				}),
			};
		}
		if (dataLimitBytes > 0 && dataLimitBytes > maxDataLimitPerUser) {
			return {
				field: "data_limit",
				message: t("userDialog.dataLimitExceedsMax", {
					original: (dataLimitBytes / BYTES_PER_GB).toFixed(2),
					max: (maxDataLimitPerUser / BYTES_PER_GB).toFixed(2),
				}),
			};
		}
	}

	const dataLimitUnchanged =
		isEditing && (editingUser?.data_limit ?? 0) === dataLimitBytes;
	if (
		minDataLimitPerUser &&
		dataLimitBytes > 0 &&
		dataLimitBytes < minDataLimitPerUser &&
		!dataLimitUnchanged
	) {
		return {
			field: "data_limit",
			message: t("userDialog.dataLimitBelowMin", {
				min: (minDataLimitPerUser / BYTES_PER_GB).toFixed(2),
			}),
		};
	}

	const normalizedNextPlanDataLimit =
		next_plan_enabled && next_plan_data_limit && next_plan_data_limit > 0
			? gigabytesToBytes(Number(next_plan_data_limit))
			: 0;

	if (maxDataLimitPerUser !== null && maxDataLimitPerUser !== undefined) {
		if (
			normalizedNextPlanDataLimit > 0 &&
			normalizedNextPlanDataLimit > maxDataLimitPerUser
		) {
			return {
				field: "next_plan_data_limit",
				message: t("userDialog.nextPlanDataLimitExceedsMax", {
					original: (normalizedNextPlanDataLimit / BYTES_PER_GB).toFixed(2),
					max: (maxDataLimitPerUser / BYTES_PER_GB).toFixed(2),
				}),
			};
		}
		if (
			normalizedNextPlanDataLimit === 0 &&
			next_plan_enabled &&
			!allowUnlimitedData
		) {
			return {
				field: "next_plan_data_limit",
				message: t("userDialog.nextPlanUnlimitedNotAllowed", {
					max: (maxDataLimitPerUser / BYTES_PER_GB).toFixed(2),
				}),
			};
		}
	}

	if (
		minDataLimitPerUser &&
		normalizedNextPlanDataLimit > 0 &&
		normalizedNextPlanDataLimit < minDataLimitPerUser
	) {
		return {
			field: "next_plan_data_limit",
			message: t("userDialog.nextPlanDataLimitBelowMin", {
				min: (minDataLimitPerUser / BYTES_PER_GB).toFixed(2),
			}),
		};
	}

	return null;
};

export const buildNextPlanPayload = (values: FormType) => {
	if (!values.next_plan_enabled) return null;
	const normalizedNextPlanDataLimit =
		values.next_plan_data_limit && values.next_plan_data_limit > 0
			? gigabytesToBytes(Number(values.next_plan_data_limit))
			: 0;
	const payload: NextPlan = {
		data_limit: normalizedNextPlanDataLimit,
		expire: values.next_plan_expire ?? 0,
		add_remaining_traffic: values.next_plan_add_remaining_traffic,
		fire_on_either: values.next_plan_fire_on_either,
	};
	if (values.next_plan_increase_data_limit !== undefined) {
		payload.increase_data_limit = values.next_plan_increase_data_limit;
	}
	if (values.next_plan_start_on_first_connect !== undefined) {
		payload.start_on_first_connect = values.next_plan_start_on_first_connect;
	}
	if (values.next_plan_trigger_on) {
		payload.trigger_on = values.next_plan_trigger_on;
	}
	if (values.next_plan_position !== undefined) {
		payload.position = values.next_plan_position;
	}
	return payload;
};

export const normalizeUserSubmitValues = (values: FormType) => {
	const normalizedSpeedLimitKbps =
		typeof values.speed_limit === "number" &&
		Number.isFinite(values.speed_limit) &&
		values.speed_limit > 0
			? Math.round(values.speed_limit * 1000)
			: 0;
	const normalizedIpLimit =
		typeof values.ip_limit === "number" &&
		Number.isFinite(values.ip_limit) &&
		values.ip_limit > 0
			? Math.floor(values.ip_limit)
			: 0;
	const normalizedStatus =
		values.status === "active" ||
		values.status === "disabled" ||
		values.status === "on_hold"
			? values.status
			: "active";

	return {
		normalizedSpeedLimitKbps,
		normalizedIpLimit,
		normalizedStatus,
	} as const;
};

export const buildCreateUserPayload = (
	values: FormType,
	serviceId: number,
	canSetCustomKey: boolean,
): UserCreateWithService => {
	const { normalizedSpeedLimitKbps, normalizedIpLimit, normalizedStatus } =
		normalizeUserSubmitValues(values);
	const nextPlanPayload = buildNextPlanPayload(values);

	const serviceBody: UserCreateWithService = {
		username: values.username,
		service_id: serviceId,
		note: values.note,
		telegram_id: values.telegram_id,
		contact_number: values.contact_number,
		group_id: values.group_id,
		tags: values.tags,
		status: normalizedStatus,
		expire: values.expire,
		data_limit: values.data_limit,
		ip_limit: normalizedIpLimit,
		speed_limit_kbps: normalizedSpeedLimitKbps,
		data_limit_reset_strategy:
			values.data_limit && values.data_limit > 0
				? values.data_limit_reset_strategy
				: "no_reset",
		on_hold_expire_duration:
			values.status === "on_hold" ? values.on_hold_expire_duration : null,
		auto_delete_in_days:
			typeof values.auto_delete_in_days === "number" &&
			values.auto_delete_in_days > 0
				? values.auto_delete_in_days
				: null,
	};
	if (canSetCustomKey && values.manual_key_entry && values.credential_key) {
		serviceBody.credential_key = values.credential_key;
	}
	if (nextPlanPayload) serviceBody.next_plans = [nextPlanPayload];
	return serviceBody;
};

export const buildEditUserPayload = (
	values: FormType,
	options: {
		selectedServiceId: number;
		editingUser: User | null;
		canConfigurePeriodicUsageReset: boolean;
		canSetCustomKey: boolean;
		requiresServiceScope: boolean;
	},
): UserCreate => {
	const {
		service_id: _serviceId,
		next_plan_enabled,
		next_plan_data_limit: _nextPlanDataLimit,
		next_plan_expire: _nextPlanExpire,
		next_plan_add_remaining_traffic: _nextPlanAddRemaining,
		next_plan_fire_on_either: _nextPlanFireOnEither,
		next_plan_increase_data_limit: _nextPlanIncreaseDataLimit,
		next_plan_start_on_first_connect: _nextPlanStartOnFirstConnect,
		next_plan_trigger_on: _nextPlanTriggerOn,
		next_plan_position: _nextPlanPosition,
		flow: _flow,
		status,
		data_limit,
		data_limit_reset_strategy,
		on_hold_expire_duration,
		ip_limit: _ipLimit,
		speed_limit: _speedLimit,
		auto_delete_in_days,
		credential_key,
		manual_key_entry,
		...rest
	} = values;
	const { normalizedSpeedLimitKbps, normalizedIpLimit, normalizedStatus } =
		normalizeUserSubmitValues(values);
	const nextPlanPayload = buildNextPlanPayload(values);

	const body: Record<string, unknown> = {
		...rest,
		data_limit,
		ip_limit: normalizedIpLimit,
		speed_limit_kbps: normalizedSpeedLimitKbps,
		status: normalizedStatus,
		on_hold_expire_duration:
			status === "on_hold" ? on_hold_expire_duration : null,
		auto_delete_in_days:
			typeof auto_delete_in_days === "number" && auto_delete_in_days > 0
				? auto_delete_in_days
				: null,
	};
	if (options.canConfigurePeriodicUsageReset) {
		body.data_limit_reset_strategy =
			data_limit && data_limit > 0 ? data_limit_reset_strategy : "no_reset";
	}
	if (options.canSetCustomKey && manual_key_entry && credential_key) {
		body.credential_key = credential_key;
	}
	if (nextPlanPayload) {
		const remainingPlans = options.editingUser?.next_plans?.slice(1) ?? [];
		body.next_plans = [nextPlanPayload, ...remainingPlans];
	} else if (
		!next_plan_enabled &&
		(options.editingUser?.next_plans?.length ?? 0) > 0
	) {
		body.next_plans = [];
	}
	if (
		options.selectedServiceId !== options.editingUser?.service_id &&
		(!options.requiresServiceScope || !options.editingUser?.service_id)
	) {
		body.service_id = options.selectedServiceId;
	}

	return body as UserCreate;
};
