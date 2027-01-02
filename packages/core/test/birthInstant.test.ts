import { describe, expect, test } from "bun:test";
import { ChildLimit, SolarTerm, type SolarTime } from "tyme4ts";
import { type GetBaziChartInput, getBaziChart } from "../src/getBaziChart.js";

const MINUTE = 60;
const HOUR = 60 * MINUTE;

const TERM_CLOCK_UTC_OFFSET = 8;

/** One city per clock, spread from the far side of the date line to east of China. */
const UTC_OFFSET_BY_CITY = {
	洛杉矶: -8,
	纽约: -5,
	伦敦: 0,
	巴黎: 1,
	仰光: 6.5,
	乌鲁木齐: 8,
	北京: 8,
	东京: 9,
	悉尼: 10,
} as const;

const JIE_NAMES = [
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

const SAMPLE_YEARS = [1912, 1950, 1988, 2000, 2024, 2060] as const;

function termOnUtc8(year: number, name: string): SolarTime {
	return SolarTerm.fromName(year, name).getJulianDay().getSolarTime();
}

function localInput(onUtc8: SolarTime, utcOffset: number): GetBaziChartInput {
	const local = onUtc8.next((utcOffset - TERM_CLOCK_UTC_OFFSET) * HOUR);
	return {
		year: local.getYear(),
		month: local.getMonth(),
		day: local.getDay(),
		hour: local.getHour(),
		minute: local.getMinute(),
		gender: 1,
	};
}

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
				const expectedBefore = termSideOf(localInput(before, TERM_CLOCK_UTC_OFFSET));
				const expectedAfter = termSideOf(localInput(after, TERM_CLOCK_UTC_OFFSET));
				expect(expectedBefore.月柱).not.toBe(expectedAfter.月柱);

				for (const [city, utcOffset] of Object.entries(UTC_OFFSET_BY_CITY)) {
					const label = `${year} ${name} ${city}`;
					expect([label, termSideOf({ ...localInput(before, utcOffset), city })]).toEqual([
						label,
						expectedBefore,
					]);
					expect([label, termSideOf({ ...localInput(after, utcOffset), city })]).toEqual([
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

	test("one birth's clock does not leak into the next, or into tyme4ts itself", () => {
		const input = { year: 1990, month: 6, day: 15, hour: 10, gender: 1 } as const;
		const fresh = getBaziChart(input);
		const shared = ChildLimit.provider;
		getBaziChart({ ...input, city: "洛杉矶" });
		expect(ChildLimit.provider).toBe(shared);
		expect(getBaziChart(input)).toEqual(fresh);
	});
});

test("a date that does not exist is rejected with a city as well as without", () => {
	const input = { year: 2000, month: 2, day: 30, hour: 12, gender: 1 } as const;
	expect(() => getBaziChart(input)).toThrow("illegal solar day");
	expect(() => getBaziChart({ ...input, city: "北京" })).toThrow("illegal solar day");
});
