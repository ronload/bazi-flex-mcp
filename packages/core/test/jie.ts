import { type SolarDay, SolarTerm, type SolarTime } from "tyme4ts";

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
