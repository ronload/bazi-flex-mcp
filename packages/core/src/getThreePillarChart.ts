import { type BirthClockReport, resolveBirthClock } from "./birthClock.js";
import { buildThreePillarChart, type ThreePillarChart } from "./calendar/chart.js";
import { formatDate } from "./lib/datetime.js";

const NOON = { hour: 12, minute: 0 };

/**
 * No location and no `useTrueSolarTime`: there is no birth time to correct. The
 * one pillar that correction could still move is 日柱, and `日柱歧义` reports it.
 */
export interface GetThreePillarChartInput {
	year: number;
	/** 1-12 */
	month: number;
	day: number;
	/** 0 = 女, 1 = 男 */
	gender: 0 | 1;
	/**
	 * IANA time zone of the birthplace. A 節 can fall on a different date there than
	 * in China. Left out, the clock is taken to be UTC+8.
	 */
	timeZone?: string;
	/** Meridian (°E) of the birthplace clock, i.e. its UTC offset × 15. Overrides `timeZone`. */
	standardMeridian?: number;
}

export interface GetThreePillarChartOutput {
	输入: {
		公历: string;
		性别: "男" | "女";
	};
	出生时钟?: BirthClockReport;
	八字: ThreePillarChart;
}

export function getThreePillarChart(input: GetThreePillarChartInput): GetThreePillarChartOutput {
	const { year, month, day, gender, timeZone, standardMeridian } = input;
	const birthClock = resolveBirthClock(
		{ year, month, day, ...NOON },
		{ timeZone, standardMeridian },
	);
	return {
		输入: {
			公历: formatDate(year, month, day),
			性别: gender === 1 ? "男" : "女",
		},
		...(birthClock?.report !== undefined ? { 出生时钟: birthClock.report } : {}),
		八字: buildThreePillarChart({
			year,
			month,
			day,
			gender,
			standardMeridian: birthClock?.standardMeridian,
			daylightSavingSeconds: birthClock?.daylightSavingSeconds,
		}),
	};
}
