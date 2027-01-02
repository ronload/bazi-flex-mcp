import { describe, expect, test } from "bun:test";
import { type BirthClockOptions, resolveBirthClock } from "../src/birthClock.js";
import { getBaziChart } from "../src/getBaziChart.js";
import { getThreePillarChart } from "../src/getThreePillarChart.js";

const DEGREES_PER_HOUR = 15;

function at(year: number, month: number, day: number, hour = 12, minute = 0) {
	return { year, month, day, hour, minute };
}

function reportOf(clockDt: ReturnType<typeof at>, place: BirthClockOptions) {
	return resolveBirthClock(clockDt, place)?.report;
}

function offsetOf(clockDt: ReturnType<typeof at>, place: BirthClockOptions) {
	const clock = resolveBirthClock(clockDt, place);
	return clock === undefined ? undefined : clock.standardMeridian / DEGREES_PER_HOUR;
}

describe("the offset in force at the birth", () => {
	/** Dates and offsets from the sources quoted in the IANA time zone database. */
	const CASES = [
		{ city: "北京", when: at(1985, 7, 15), offset: 8, daylightSaving: 0 },
		{ city: "北京", when: at(1986, 5, 4, 1, 59), offset: 8, daylightSaving: 0 },
		{ city: "北京", when: at(1986, 5, 4, 3), offset: 9, daylightSaving: 60 },
		{ city: "成都", when: at(1988, 7, 15), offset: 9, daylightSaving: 60 },
		{ city: "乌鲁木齐", when: at(1991, 9, 14), offset: 9, daylightSaving: 60 },
		{ city: "北京", when: at(1992, 7, 15), offset: 8, daylightSaving: 0 },
		{ city: "台北", when: at(1940, 7, 15), offset: 9, daylightSaving: 0 },
		{ city: "台北", when: at(1975, 7, 15), offset: 9, daylightSaving: 60 },
		{ city: "香港", when: at(1974, 1, 15), offset: 9, daylightSaving: 60 },
		{ city: "新加坡", when: at(1981, 12, 31), offset: 7.5, daylightSaving: 0 },
		{ city: "新加坡", when: at(1982, 1, 2), offset: 8, daylightSaving: 0 },
		{ city: "首尔", when: at(1960, 1, 15), offset: 8.5, daylightSaving: 0 },
		{ city: "首尔", when: at(1961, 9, 15), offset: 9, daylightSaving: 0 },
		{ city: "首尔", when: at(1988, 7, 15), offset: 10, daylightSaving: 60 },
		{ city: "纽约", when: at(2000, 7, 15), offset: -4, daylightSaving: 60 },
		{ city: "纽约", when: at(2000, 1, 15), offset: -5, daylightSaving: 0 },
		{ city: "悉尼", when: at(2000, 1, 15), offset: 11, daylightSaving: 60 },
		{ city: "布里斯班", when: at(2000, 1, 15), offset: 10, daylightSaving: 0 },
	] as const;

	for (const { city, when, offset, daylightSaving } of CASES) {
		test(`${city} ${when.year}-${when.month}-${when.day} ${when.hour}:${when.minute}`, () => {
			expect(reportOf(when, { city })).toMatchObject({
				UTC偏移: offset,
				夏令时分钟: daylightSaving,
			});
			expect(offsetOf(when, { city })).toBe(offset);
		});
	}
});

describe("mainland China before 1950", () => {
	const WARTIME = at(1943, 7, 15);

	test("上海 follows its own record, wartime Japanese hours included", () => {
		expect(offsetOf(WARTIME, { city: "上海" })).toBe(9);
	});

	test("other cities stay on UTC+8, because the zone does not record them", () => {
		for (const place of [{ city: "重庆" }, { timeZone: "Asia/Shanghai" }]) {
			expect(offsetOf(WARTIME, place)).toBe(8);
			expect(reportOf(WARTIME, place)).toBeUndefined();
		}
	});
});

describe("which clock is used", () => {
	const SUMMER = at(1988, 7, 15);
	const CHENGDU = { lat: 30.5728, lon: 104.0668 };

	test("a meridian beats a time zone, which beats the city, which beats the coordinates", () => {
		const place = { city: "成都", ...CHENGDU };
		expect(offsetOf(SUMMER, { ...place, timeZone: "Asia/Urumqi", standardMeridian: 105 })).toBe(7);
		expect(offsetOf(SUMMER, { ...place, timeZone: "Asia/Urumqi" })).toBe(6);
		expect(offsetOf(SUMMER, place)).toBe(9);
		expect(offsetOf(SUMMER, CHENGDU)).toBe(7);
		expect(offsetOf(SUMMER, {})).toBeUndefined();
	});
});

describe("on a night the clock changed", () => {
	const NEW_YORK = { city: "纽约" };

	test("a repeated hour is read the first time round", () => {
		expect(reportOf(at(2000, 10, 29, 1, 30), NEW_YORK)).toEqual({
			时区: "America/New_York",
			UTC偏移: -4,
			夏令时分钟: 60,
			钟面异常: "重复",
		});
		expect(reportOf(at(2000, 10, 29, 2), NEW_YORK)).not.toHaveProperty("钟面异常");
	});

	test("a skipped hour is read on the clock before the change, with nothing to take off", () => {
		expect(reportOf(at(2000, 4, 2, 2, 30), NEW_YORK)).toEqual({
			时区: "America/New_York",
			UTC偏移: -5,
			夏令时分钟: 0,
			钟面异常: "不存在",
		});
		expect(reportOf(at(2000, 4, 2, 3), NEW_YORK)).not.toHaveProperty("钟面异常");
	});
});

describe("daylight saving and the pillars", () => {
	const AFTERNOON = { ...at(1988, 7, 15, 13, 20), gender: 1 } as const;

	test("上海 13:20 in the summer of 1988 is 午时, as it was 12:20 by the sun", () => {
		const chart = getBaziChart({ ...AFTERNOON, city: "上海" });
		expect(chart.真太阳时?.真太阳时).toBe("1988-07-15 12:20");
		expect(chart.八字.四柱).toBe("戊辰 己未 辛未 甲午");
	});

	test("it comes off without a location or true solar time as well", () => {
		for (const place of [
			{ timeZone: "Asia/Shanghai" },
			{ city: "上海", useTrueSolarTime: false },
		]) {
			expect(getBaziChart({ ...AFTERNOON, ...place }).八字.四柱).toBe("戊辰 己未 辛未 甲午");
		}
	});

	test("it can take a birth just after midnight back to the 子时 before", () => {
		const midnight = { ...at(1988, 7, 16, 0, 30), gender: 1, timeZone: "Asia/Shanghai" } as const;
		const standard = getBaziChart({ ...midnight, timeZone: undefined, ...at(1988, 7, 15, 23, 30) });
		expect(getBaziChart(midnight).八字.柱位详细.日柱).toEqual(standard.八字.柱位详细.日柱);
	});

	test("without an hour, every time on the clock that date has the day pillar reported", () => {
		const date = { year: 1988, month: 7, day: 15, gender: 1, timeZone: "Asia/Shanghai" } as const;
		const { 日柱歧义, 柱位详细 } = getThreePillarChart(date).八字;
		expect(日柱歧义.时刻).toBe("1988-07-16T00:00:00");
		for (const [hour, minute] of [
			[0, 0],
			[12, 0],
			[23, 59],
		] as const) {
			const full = getBaziChart({ ...date, hour, minute }).八字;
			expect(full.柱位详细.日柱.干支).toBe(柱位详细.日柱.干支);
		}
	});
});
