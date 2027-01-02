import type { SixtyCycle, SolarDay } from "tyme4ts";
import { formatDate } from "../lib/datetime.js";

const ROLLOVER_TIME = "23:00:00";

export interface DaySplitPillar {
	日柱: string;
	日主: string;
}

/**
 * The day pillar moves on at 23:00, so a date alone never settles it. Unlike
 * `TermAmbiguity` this applies to every date, and the chart takes the side
 * before the moment, which covers 23 of the 24 hours.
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

export function dayPillarAmbiguityOf(day: SolarDay): DayPillarAmbiguity {
	const cycle = day.getSixtyCycleDay().getSixtyCycle();
	const date = formatDate(day.getYear(), day.getMonth(), day.getDay());
	return {
		时刻: `${date}T${ROLLOVER_TIME}`,
		此刻之前: splitPillarOf(cycle),
		此刻之后: splitPillarOf(cycle.next(1)),
	};
}
