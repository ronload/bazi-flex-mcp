import { SolarTime } from "tyme4ts";
import { formatDate, pad2 } from "../lib/datetime.js";
import type { ClockDateTime } from "../lib/solarTime.js";

/** tyme4ts states every solar term as a reading of the UTC+8 clock. */
const TERM_CLOCK_MERIDIAN = 120;

const SECONDS_PER_DEGREE = 240;

/**
 * One moment read from two clocks. A solar term happens at a single instant
 * everywhere, so a birth can only be placed before or after it once both are on
 * the same clock. True solar time is not that clock: it belongs to 日柱 and 时柱.
 */
export interface TwoClockInstant {
	onBirthClock: SolarTime;
	onTermClock: SolarTime;
}

export function toTymeTime(dt: ClockDateTime): SolarTime {
	return SolarTime.fromYmdHms(dt.year, dt.month, dt.day, dt.hour, dt.minute, dt.second ?? 0);
}

export function toIso(time: SolarTime): string {
	const day = time.getSolarDay();
	const date = formatDate(day.getYear(), day.getMonth(), day.getDay());
	return `${date}T${pad2(time.getHour())}:${pad2(time.getMinute())}:${pad2(time.getSecond())}`;
}

export function secondsAfter(instant: TwoClockInstant, seconds: number): TwoClockInstant {
	return {
		onBirthClock: instant.onBirthClock.next(seconds),
		onTermClock: instant.onTermClock.next(seconds),
	};
}

/** A birth clock nobody specified is taken to be the term clock itself. */
export function twoClockInstantOf(
	clockDt: ClockDateTime,
	standardMeridian: number = TERM_CLOCK_MERIDIAN,
): TwoClockInstant {
	const onBirthClock = toTymeTime(clockDt);
	const secondsBehindTermClock = Math.round(
		(TERM_CLOCK_MERIDIAN - standardMeridian) * SECONDS_PER_DEGREE,
	);
	return { onBirthClock, onTermClock: onBirthClock.next(secondsBehindTermClock) };
}
