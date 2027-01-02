import { describe, expect, test } from "bun:test";
import { type GetBaziChartInput, getBaziChart } from "../src/getBaziChart.js";
import { birthAt, JIE_NAMES, onZoneClock, termOnUtc8 } from "./jie.js";

const MINUTE = 60;

/** 乌鲁木齐 shares the clock of 北京, which runs two hours ahead of its own sun. */
const TIME_ZONE_BY_CITY = {
	洛杉矶: "America/Los_Angeles",
	纽约: "America/New_York",
	伦敦: "Europe/London",
	巴黎: "Europe/Paris",
	仰光: "Asia/Yangon",
	乌鲁木齐: "Asia/Shanghai",
	北京: "Asia/Shanghai",
	东京: "Asia/Tokyo",
	悉尼: "Australia/Sydney",
} as const;

const SAMPLE_YEARS = [1912, 1950, 1988, 2000, 2024, 2060] as const;

function termSideOf(input: GetBaziChartInput) {
	const { 柱位详细, 起运 } = getBaziChart(input).八字;
	return { 年柱: 柱位详细.年柱.干支, 月柱: 柱位详细.月柱.干支, 起运 };
}

describe("solar terms are compared as instants", () => {
	test("纽约 turns over at 07:40 local time on 2000-02-04, when 立春 happens there", () => {
		const morning = { year: 2000, month: 2, day: 4, hour: 7, gender: 1, city: "纽约" } as const;
		expect(termSideOf({ ...morning, minute: 40 })).toMatchObject({ 年柱: "己卯", 月柱: "丁丑" });
		expect(termSideOf({ ...morning, minute: 41 })).toMatchObject({ 年柱: "庚辰", 月柱: "戊寅" });
	});

	test("北京 is past 立春 by the clock even while true solar time still lags it", () => {
		// Probe C2 of the CC0 Jade Almanac convention audit v1.2.1, with a location.
		// feng-shui-institute.org and bazi-calculator.com both returned these pillars.
		const chart = getBaziChart({
			year: 1988,
			month: 2,
			day: 4,
			hour: 23,
			gender: 1,
			city: "北京",
		});
		expect(chart.真太阳时?.真太阳时).toBe("1988-02-04 22:31");
		expect(chart.八字.四柱).toBe("戊辰 甲寅 己丑 乙亥");
	});

	test("one instant has one 年柱, 月柱 and 起运 in every city, on both sides of every 節", () => {
		for (const year of SAMPLE_YEARS) {
			for (const name of JIE_NAMES) {
				const at = termOnUtc8(year, name);
				const before = at.next(-MINUTE);
				const after = at.next(MINUTE);
				const expectedBefore = termSideOf(birthAt(before));
				const expectedAfter = termSideOf(birthAt(after));
				expect(expectedBefore.月柱).not.toBe(expectedAfter.月柱);

				for (const [city, timeZone] of Object.entries(TIME_ZONE_BY_CITY)) {
					const label = `${year} ${name} ${city}`;
					expect([label, termSideOf({ ...birthAt(onZoneClock(before, timeZone)), city })]).toEqual([
						label,
						expectedBefore,
					]);
					expect([label, termSideOf({ ...birthAt(onZoneClock(after, timeZone)), city })]).toEqual([
						label,
						expectedAfter,
					]);
				}
			}
		}
	});

	test("the clock alone is enough to place the birth, without a location", () => {
		const evening = { year: 2000, month: 2, day: 4, hour: 20, gender: 1 } as const;
		const newYork = getBaziChart({ ...evening, standardMeridian: -75 });
		expect(newYork.真太阳时).toBeUndefined();
		expect(newYork.八字.四柱).toBe("庚辰 戊寅 壬辰 庚戌");
		expect(getBaziChart(evening).八字.四柱).toBe("己卯 丁丑 壬辰 庚戌");
	});
});

describe("大运 is dated at the birthplace", () => {
	test("a New Year's Eve birth keeps its own year when UTC+8 is already in the next", () => {
		for (const gender of [0, 1] as const) {
			const { 大运, 起运日期 } = getBaziChart({
				year: 1999,
				month: 12,
				day: 31,
				hour: 20,
				gender,
				city: "纽约",
			}).八字;
			const first = 大运[0];
			if (first === undefined) throw new Error("no 大运");
			expect(first.起始年份).toBe(Number(起运日期.split("-")[0]));
			expect(first.起始年龄).toBe(first.起始年份 - 1999 + 1);
		}
	});
});

test("a date that does not exist is rejected with a city as well as without", () => {
	const input = { year: 2000, month: 2, day: 30, hour: 12, gender: 1 } as const;
	expect(() => getBaziChart(input)).toThrow("illegal solar day");
	expect(() => getBaziChart({ ...input, city: "北京" })).toThrow("illegal solar day");
});
