export type JalaliDate = {
	jy: number;
	jm: number;
	jd: number;
};

export const JALALI_MONTH_NAMES = [
	"فروردین",
	"اردیبهشت",
	"خرداد",
	"تیر",
	"مرداد",
	"شهریور",
	"مهر",
	"آبان",
	"آذر",
	"دی",
	"بهمن",
	"اسفند",
] as const;

export const JALALI_WEEKDAYS_SHORT = [
	"ش",
	"ی",
	"د",
	"س",
	"چ",
	"پ",
	"ج",
] as const;

const JALALI_BREAKS = [
	-61, 9, 38, 199, 426, 686, 756, 818, 1111, 1181, 1210, 1635, 2060, 2097, 2192,
	2262, 2324, 2394, 2456, 3178,
];

const div = (a: number, b: number) => Math.trunc(a / b);
const mod = (a: number, b: number) => a - Math.trunc(a / b) * b;

const jalCal = (jy: number) => {
	const gy = jy + 621;
	let leapJ = -14;
	let jp = JALALI_BREAKS[0];
	let jump = 0;

	for (let i = 1; i < JALALI_BREAKS.length; i += 1) {
		const jm = JALALI_BREAKS[i];
		jump = jm - jp;
		if (jy < jm) break;
		leapJ = leapJ + div(jump, 33) * 8 + div(mod(jump, 33), 4);
		jp = jm;
	}

	let n = jy - jp;
	leapJ = leapJ + div(n, 33) * 8 + div(mod(n, 33) + 3, 4);
	if (mod(jump, 33) === 4 && jump - n === 4) {
		leapJ += 1;
	}

	const leapG = div(gy, 4) - div((div(gy, 100) + 1) * 3, 4) - 150;
	const march = 20 + leapJ - leapG;

	if (jump - n < 6) {
		n = n - jump + div(jump + 4, 33) * 33;
	}
	let leap = mod(mod(n + 1, 33) - 1, 4);
	if (leap === -1) leap = 4;

	return { leap, gy, march };
};

const g2d = (gy: number, gm: number, gd: number) => {
	let d =
		div((gy + div(gm - 8, 6) + 100100) * 1461, 4) +
		div(153 * mod(gm + 9, 12) + 2, 5) +
		gd -
		34840408;
	d = d - div(div(gy + 100100 + div(gm - 8, 6), 100) * 3, 4) + 752;
	return d;
};

const d2g = (jdn: number) => {
	let j = 4 * jdn + 139361631;
	j = j + div(div(4 * jdn + 183187720, 146097) * 3, 4) * 4 - 3908;
	const i = div(mod(j, 1461), 4) * 5 + 308;
	const gd = div(mod(i, 153), 5) + 1;
	const gm = mod(div(i, 153), 12) + 1;
	const gy = div(j, 1461) - 100100 + div(8 - gm, 6);
	return { gy, gm, gd };
};

const j2d = (jy: number, jm: number, jd: number) => {
	const r = jalCal(jy);
	return g2d(r.gy, 3, r.march) + (jm - 1) * 31 - div(jm, 7) * (jm - 7) + jd - 1;
};

const d2j = (jdn: number): JalaliDate => {
	const gy = d2g(jdn).gy;
	let jy = gy - 621;
	const r = jalCal(jy);
	const jdn1f = g2d(gy, 3, r.march);
	let k = jdn - jdn1f;
	let jm: number;
	let jd: number;
	if (k >= 0) {
		if (k <= 185) {
			jm = 1 + div(k, 31);
			jd = mod(k, 31) + 1;
			return { jy, jm, jd };
		}
		k -= 186;
	} else {
		jy -= 1;
		k += 179;
		if (r.leap === 1) k += 1;
	}
	jm = 7 + div(k, 30);
	jd = mod(k, 30) + 1;
	return { jy, jm, jd };
};

export const toJalali = (date: Date): JalaliDate =>
	d2j(g2d(date.getFullYear(), date.getMonth() + 1, date.getDate()));

export const toGregorianDate = (
	jy: number,
	jm: number,
	jd: number,
	hour = 12,
	minute = 0,
): Date => {
	const { gy, gm, gd } = d2g(j2d(jy, jm, jd));
	return new Date(gy, gm - 1, gd, hour, minute, 0, 0);
};

export const isJalaliLeapYear = (jy: number): boolean => jalCal(jy).leap === 0;

export const jalaliMonthLength = (jy: number, jm: number): number => {
	if (jm <= 6) return 31;
	if (jm <= 11) return 30;
	return isJalaliLeapYear(jy) ? 30 : 29;
};

export const jalaliDayOfWeekSaturdayStart = (
	jy: number,
	jm: number,
	jd: number,
): number => {
	const date = toGregorianDate(jy, jm, jd, 12, 0);
	return (date.getDay() + 1) % 7;
};

export const addJalaliMonths = (
	jy: number,
	jm: number,
	delta: number,
): { jy: number; jm: number } => {
	const total = jy * 12 + (jm - 1) + delta;
	return {
		jy: Math.floor(total / 12),
		jm: mod(total, 12) + 1,
	};
};

export const isSameJalaliDay = (a: JalaliDate, b: JalaliDate): boolean =>
	a.jy === b.jy && a.jm === b.jm && a.jd === b.jd;
