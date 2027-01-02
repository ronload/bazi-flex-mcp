import { describe, expect, test } from "bun:test";
import { z } from "zod";
import { callTool, payloadOf } from "./testClient.js";

const chartPayload = z.object({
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

describe("getBaziChartPartial utcOffset", () => {
	const NEW_YORK_1952 = { year: 1952, month: 2, day: 4, gender: 1 };

	const partialPayload = z.object({
		八字: z.object({ 三柱: z.string(), 节气歧义: z.object({ 时刻: z.string() }).nullable() }),
	});

	async function partialChartOf(args: Record<string, unknown>) {
		return partialPayload.parse(await payloadOf("getBaziChartPartial", args)).八字;
	}

	test("reports 立春 on the date it fell on at the birthplace", async () => {
		const chart = await partialChartOf({ ...NEW_YORK_1952, utcOffset: -5 });
		expect(chart.节气歧义?.时刻).toStartWith("1952-02-04T15:5");
		expect(chart.三柱).toBe("壬辰 壬寅 庚辰");
	});

	test("defaults to UTC+8", async () => {
		const chart = await partialChartOf(NEW_YORK_1952);
		expect(chart.节气歧义).toBeNull();
		expect(chart).toEqual(await partialChartOf({ ...NEW_YORK_1952, utcOffset: 8 }));
	});

	test("rejects an offset no clock has ever used", async () => {
		const result = await callTool("getBaziChartPartial", { ...NEW_YORK_1952, utcOffset: 120 });
		expect(result.isError).toBe(true);
	});
});
