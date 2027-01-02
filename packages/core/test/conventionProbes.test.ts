/**
 * All 13 probes of the Jade Almanac BaZi Calculator Convention Audit v1.2.1
 * (https://jadealmanac.com/bazi-calculator/conventions, CC0), with the pillars
 * that three of the audited implementations returned. They follow different
 * conventions, so each one is matched under the options that select its own.
 */

import { describe, expect, test } from "bun:test";
import { type GetBaziChartInput, getBaziChart } from "../src/getBaziChart.js";

type Birth = Pick<GetBaziChartInput, "year" | "month" | "day" | "hour" | "minute" | "gender">;
type Place = Pick<GetBaziChartInput, "city" | "longitude" | "latitude" | "standardMeridian">;

interface Probe {
	id: string;
	birth: Birth;
	place: Place;
	tyme4ts: string;
	lunarJavascript: string;
	fengShuiInstitute: string;
}

const BEIJING: Place = { city: "北京" };
const KASHGAR: Place = { longitude: 75.9, latitude: 39.5, standardMeridian: 120 };

const CHINA_SUMMER_TIME_MERIDIAN = 135;

function at(year: number, month: number, day: number, hour: number, minute = 0): Birth {
	return { year, month, day, hour, minute, gender: 1 };
}

function unanimous(pillars: string) {
	return { tyme4ts: pillars, lunarJavascript: pillars, fengShuiInstitute: pillars };
}

const LATE_ZI_HOUR = at(1990, 6, 15, 23, 30);
const SUMMER_TIME_AFTERNOON = at(1988, 7, 15, 15, 30);

const PROBES: readonly Probe[] = [
	{
		id: "BASE",
		birth: at(1995, 6, 20, 10),
		place: BEIJING,
		...unanimous("乙亥 壬午 壬午 乙巳"),
	},
	{
		id: "A1 after 立春, before Chinese New Year",
		birth: at(1985, 2, 10, 12),
		place: BEIJING,
		...unanimous("乙丑 戊寅 庚辰 壬午"),
	},
	{
		id: "A2 after Chinese New Year, before 立春",
		birth: at(1966, 1, 28, 12),
		place: BEIJING,
		...unanimous("乙巳 己丑 丁亥 丙午"),
	},
	{
		id: "B1 late 子时",
		birth: LATE_ZI_HOUR,
		place: BEIJING,
		tyme4ts: "庚午 壬午 壬子 庚子",
		lunarJavascript: "庚午 壬午 辛亥 庚子",
		fengShuiInstitute: "庚午 壬午 辛亥 庚子",
	},
	{
		id: "B2 control for B1",
		birth: at(1990, 6, 15, 22, 30),
		place: BEIJING,
		...unanimous("庚午 壬午 辛亥 己亥"),
	},
	{
		id: "C1 before 立春 and before 23:00",
		birth: at(1988, 2, 4, 22),
		place: BEIJING,
		...unanimous("丁卯 癸丑 己丑 乙亥"),
	},
	{
		id: "C2 after 立春 and at 23:00",
		birth: at(1988, 2, 4, 23),
		place: BEIJING,
		tyme4ts: "戊辰 甲寅 庚寅 丙子",
		lunarJavascript: "戊辰 甲寅 己丑 丙子",
		fengShuiInstitute: "戊辰 甲寅 己丑 乙亥",
	},
	{
		id: "D1 喀什, three hours behind its clock",
		birth: at(1995, 6, 15, 9, 20),
		place: KASHGAR,
		tyme4ts: "乙亥 壬午 丁丑 乙巳",
		lunarJavascript: "乙亥 壬午 丁丑 乙巳",
		fengShuiInstitute: "乙亥 壬午 丁丑 癸卯",
	},
	{
		id: "D2 control for D1",
		birth: at(1995, 6, 15, 9, 20),
		place: BEIJING,
		...unanimous("乙亥 壬午 丁丑 乙巳"),
	},
	{
		id: "E1 inside the 1988 summer time window",
		birth: SUMMER_TIME_AFTERNOON,
		place: BEIJING,
		...unanimous("戊辰 己未 辛未 丙申"),
	},
	{
		id: "E2 control for E1",
		birth: at(1988, 11, 15, 15, 30),
		place: BEIJING,
		...unanimous("戊辰 癸亥 甲戌 壬申"),
	},
	{
		id: "F1 before 立秋",
		birth: at(2024, 8, 7, 8),
		place: BEIJING,
		...unanimous("甲辰 辛未 癸卯 丙辰"),
	},
	{
		id: "F2 after 立秋",
		birth: at(2024, 8, 7, 9),
		place: BEIJING,
		tyme4ts: "甲辰 壬申 癸卯 丁巳",
		lunarJavascript: "甲辰 壬申 癸卯 丁巳",
		fengShuiInstitute: "甲辰 壬申 癸卯 丙辰",
	},
];

function pillarsOf(input: GetBaziChartInput): string {
	return getBaziChart(input).八字.四柱;
}

describe("Jade Almanac convention probes", () => {
	for (const { id, birth, place, tyme4ts, lunarJavascript, fengShuiInstitute } of PROBES) {
		test(id, () => {
			expect({
				"clock only": pillarsOf(birth),
				"clock only, sect 2": pillarsOf({ ...birth, sect: 2 }),
				"birthplace, sect 2": pillarsOf({ ...birth, ...place, sect: 2 }),
			}).toEqual({
				"clock only": tyme4ts,
				"clock only, sect 2": lunarJavascript,
				"birthplace, sect 2": fengShuiInstitute,
			});
		});
	}

	test("B1 with summer time taken off is what bazi-calculator.com returned", () => {
		const pillars = pillarsOf({
			...LATE_ZI_HOUR,
			...BEIJING,
			standardMeridian: CHINA_SUMMER_TIME_MERIDIAN,
		});
		expect(pillars).toBe("庚午 壬午 辛亥 己亥");
	});

	test("E1 with summer time taken off moves from 申时 to 未时", () => {
		const pillars = pillarsOf({
			...SUMMER_TIME_AFTERNOON,
			...BEIJING,
			standardMeridian: CHINA_SUMMER_TIME_MERIDIAN,
		});
		expect(pillars).toBe("戊辰 己未 辛未 乙未");
	});
});
