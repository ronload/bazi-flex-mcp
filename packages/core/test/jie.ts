import { type SolarDay, SolarTerm, SolarTime } from "tyme4ts";

const TERM_CLOCK_UTC_OFFSET = 8;

const SECONDS_PER_HOUR = 3600;

export const JIE_NAMES = [
	"小寒",
	"立春",
	"惊蛰",
	"清明",
	"立夏",
	"芒种",
	"小暑",
	"立秋",
	"白露",
	"寒露",
	"立冬",
	"大雪",
] as const;

export function termOnUtc8(year: number, name: string): SolarTime {
	return SolarTerm.fromName(year, name).getJulianDay().getSolarTime();
}

export function onClock(onUtc8: SolarTime, utcOffset: number): SolarTime {
	return onUtc8.next((utcOffset - TERM_CLOCK_UTC_OFFSET) * SECONDS_PER_HOUR);
}

/** Goes from the instant to the clock, the opposite way to the code under test. */
export function onZoneClock(onUtc8: SolarTime, timeZone: string): SolarTime {
	const utc = onClock(onUtc8, 0);
	const { year, month, day } = dateOf(utc.getSolarDay());
	const instant = Date.UTC(year, month - 1, day, utc.getHour(), utc.getMinute(), utc.getSecond());
	const reading = new Date(instant).toLocaleString("sv-SE", { timeZone });
	const fields = reading.split(/\D+/).map(Number);
	const [
		y = Number.NaN,
		mo = Number.NaN,
		d = Number.NaN,
		h = Number.NaN,
		mi = Number.NaN,
		sec = Number.NaN,
	] = fields;
	return SolarTime.fromYmdHms(y, mo, d, h, mi, sec);
}

export function dateOf(day: SolarDay) {
	return { year: day.getYear(), month: day.getMonth(), day: day.getDay() };
}

export function birthAt(local: SolarTime) {
	return {
		...dateOf(local.getSolarDay()),
		hour: local.getHour(),
		minute: local.getMinute(),
		gender: 1,
	} as const;
}
