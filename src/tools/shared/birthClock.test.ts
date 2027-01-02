import { describe, expect, test } from "bun:test";
import { z } from "zod";
import { callTool, payloadOf } from "./testClient.js";

const birthClockPayload = z
	.object({ 时区: z.string(), UTC偏移: z.number(), 夏令时分钟: z.number() })
	.optional();

const chartPayload = z.object({
	出生时钟: birthClockPayload,
	真太阳时: z.object({ 修正分钟: z.number() }).optional(),
	八字: z.object({ 四柱: z.string() }),
});

async function chartOf(args: Record<string, unknown>) {
	return chartPayload.parse(await payloadOf("getBaziChart", args));
}

/** Probe D1 of the CC0 Jade Almanac convention audit v1.2.1. */
const KASHGAR = {
	year: 1995,
	month: 6,
	day: 15,
	hour: 9,
	minute: 20,
	gender: 1,
	longitude: 75.9,
	latitude: 39.5,
};

describe("getBaziChart utcOffset", () => {
	test("corrects Kashgar from the Beijing clock it runs on", async () => {
		const chart = await chartOf({ ...KASHGAR, utcOffset: 8 });
		expect(chart.真太阳时?.修正分钟).toBe(-176.6);
		// The pillars feng-shui-institute.org returned for the same probe.
		expect(chart.八字.四柱).toBe("乙亥 壬午 丁丑 癸卯");
	});

	test("keeps a birth in Tonga on its own day, though its clock is across the date line", async () => {
		const tonga = { ...KASHGAR, hour: 12, minute: 0, longitude: -175.2, latitude: -21.1 };
		const chart = await chartOf({ ...tonga, utcOffset: 13 });
		expect(chart.真太阳时?.修正分钟).toBeCloseTo(-41, 0);
		expect(chart.八字.四柱).toBe("乙亥 壬午 丁丑 丙午");
	});

	test("places the birth against 立春 even without a location", async () => {
		const evening = { year: 2000, month: 2, day: 4, hour: 20, gender: 1 };
		const newYork = await chartOf({ ...evening, utcOffset: -5 });
		expect(newYork.真太阳时).toBeUndefined();
		expect(newYork.八字.四柱).toBe("庚辰 戊寅 壬辰 庚戌");
		expect((await chartOf(evening)).八字.四柱).toBe("己卯 丁丑 壬辰 庚戌");
	});

	test("rejects an offset no clock has ever used", async () => {
		expect((await callTool("getBaziChart", { ...KASHGAR, utcOffset: 120 })).isError).toBe(true);
	});
});

describe("getBaziChart historical clock", () => {
	const SUMMER_OF_1988 = { year: 1988, month: 7, day: 15, hour: 13, minute: 20, gender: 1 };
	const CHINA_SUMMER_TIME = { 时区: "Asia/Shanghai", UTC偏移: 9, 夏令时分钟: 60 };

	test("takes daylight saving off for a city, for coordinates with a time zone, and for a country", async () => {
		for (const place of [
			{ city: "上海" },
			{ longitude: 120.58, latitude: 30, timeZone: "Asia/Shanghai" },
			{ timeZone: "Asia/Shanghai" },
		]) {
			const chart = await chartOf({ ...SUMMER_OF_1988, ...place });
			expect(chart.八字.四柱).toBe("戊辰 己未 辛未 甲午");
			expect(chart.出生时钟).toEqual(CHINA_SUMMER_TIME);
		}
	});

	test("says nothing about a clock it only guessed or was told", async () => {
		expect((await chartOf(SUMMER_OF_1988)).出生时钟).toBeUndefined();
		const told = await chartOf({ ...SUMMER_OF_1988, city: "上海", utcOffset: 8 });
		expect(told.出生时钟).toBeUndefined();
		expect(told.八字.四柱).toBe("戊辰 己未 辛未 乙未");
	});

	test("rejects a time zone that does not exist", async () => {
		for (const name of ["getBaziChart", "getBaziChartPartial"] as const) {
			const result = await callTool(name, { ...SUMMER_OF_1988, timeZone: "Asia/Chengdu" });
			expect(result.isError).toBe(true);
			expect(result.content[0]?.text).toContain("Unknown time zone");
		}
	});
});

describe("getBaziChartPartial birth clock", () => {
	const FEB_4_1952 = { year: 1952, month: 2, day: 4, gender: 1 };

	const partialPayload = z.object({
		meta: z.object({ disclaimer: z.object({ 日柱定法: z.string() }) }),
		出生时钟: birthClockPayload,
		八字: z.object({
			三柱: z.string(),
			节气歧义: z.object({ 时刻: z.string() }).nullable(),
			日柱歧义: z.object({ 时刻: z.string() }),
		}),
	});

	async function partialPayloadOf(args: Record<string, unknown>) {
		return partialPayload.parse(await payloadOf("getBaziChartPartial", args));
	}

	async function partialChartOf(args: Record<string, unknown>) {
		return (await partialPayloadOf(args)).八字;
	}

	test("reports 立春 on the date it fell on at the birthplace", async () => {
		for (const clock of [{ utcOffset: -5 }, { timeZone: "America/New_York" }]) {
			const chart = await partialChartOf({ ...FEB_4_1952, ...clock });
			expect(chart.节气歧义?.时刻).toStartWith("1952-02-04T15:5");
			expect(chart.三柱).toBe("壬辰 壬寅 庚辰");
		}
	});

	test("moves the day pillar on an hour later by the clock during daylight saving", async () => {
		const inChina = { year: 1988, day: 15, gender: 1, timeZone: "Asia/Shanghai" };
		const winter = await partialPayloadOf({ ...inChina, month: 1 });
		expect(winter.八字.日柱歧义.时刻).toBe("1988-01-15T23:00:00");
		expect(winter.meta.disclaimer.日柱定法).not.toContain("夏令时");

		const summer = await partialPayloadOf({ ...inChina, month: 7 });
		expect(summer.八字.日柱歧义.时刻).toBe("1988-07-16T00:00:00");
		expect(summer.meta.disclaimer.日柱定法).toContain("夏令时");
		expect(summer.出生时钟?.夏令时分钟).toBe(60);
	});

	test("defaults to UTC+8", async () => {
		const chart = await partialChartOf(FEB_4_1952);
		expect(chart.节气歧义).toBeNull();
		expect(chart).toEqual(await partialChartOf({ ...FEB_4_1952, utcOffset: 8 }));
	});

	test("rejects an offset no clock has ever used", async () => {
		const result = await callTool("getBaziChartPartial", { ...FEB_4_1952, utcOffset: 120 });
		expect(result.isError).toBe(true);
	});
});
