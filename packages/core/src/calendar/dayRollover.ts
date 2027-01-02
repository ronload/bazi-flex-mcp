import type { SixtyCycle, SolarDay } from "tyme4ts";
import { toIso, toTymeTime } from "./twoClockInstant.js";

const ROLLOVER = { hour: 23, minute: 0 };

export interface DaySplitPillar {
	日柱: string;
	日主: string;
}

/**
 * The day pillar moves on at 23:00, so a date alone never settles it. Unlike
 * `TermAmbiguity` this applies to every date, and the chart takes the side
 * before the moment, which covers at least 23 of the 24 hours. Under an hour of
 * daylight saving the moment is midnight by the clock, and the whole date is before it.
 */
export interface DayPillarAmbiguity {
	/** Read from the birth clock. */
	时刻: string;
	此刻之前: DaySplitPillar;
	此刻之后: DaySplitPillar;
}

function splitPillarOf(cycle: SixtyCycle): DaySplitPillar {
	return { 日柱: cycle.toString(), 日主: cycle.getHeavenStem().toString() };
}

export function dayPillarAmbiguityOf(day: SolarDay, daylightSavingSeconds = 0): DayPillarAmbiguity {
	const cycle = day.getSixtyCycleDay().getSixtyCycle();
	const rollover = toTymeTime({
		year: day.getYear(),
		month: day.getMonth(),
		day: day.getDay(),
		...ROLLOVER,
	}).next(daylightSavingSeconds);
	return {
		时刻: toIso(rollover),
		此刻之前: splitPillarOf(cycle),
		此刻之后: splitPillarOf(cycle.next(1)),
	};
}
