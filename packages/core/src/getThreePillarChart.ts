import { buildThreePillarChart, type ThreePillarChart } from "./calendar/chart.js";
import { formatDate } from "./lib/datetime.js";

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
	 * Meridian (°E) of the birthplace clock, i.e. its UTC offset × 15. A 節 can fall
	 * on a different date there than in China. Left out, the clock is taken to be UTC+8.
	 */
	standardMeridian?: number;
}

export interface GetThreePillarChartOutput {
	输入: {
		公历: string;
		性别: "男" | "女";
	};
	八字: ThreePillarChart;
}

export function getThreePillarChart(input: GetThreePillarChartInput): GetThreePillarChartOutput {
	const { year, month, day, gender, standardMeridian } = input;
	return {
		输入: {
			公历: formatDate(year, month, day),
			性别: gender === 1 ? "男" : "女",
		},
		八字: buildThreePillarChart({ year, month, day, gender, standardMeridian }),
	};
}
