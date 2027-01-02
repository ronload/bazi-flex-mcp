import { describe, expect, test } from "bun:test";
import { callTool, payloadOf } from "../shared/testClient.js";

/** Probe B1 of the CC0 Jade Almanac convention audit v1.2.1. */
const LATE_ZI_HOUR = { year: 1990, month: 6, day: 15, hour: 23, minute: 30, gender: 1 };

describe("getBaziChart dayBoundary", () => {
	test("leaves the chart alone when it is not given", async () => {
		const chart = await payloadOf("getBaziChart", LATE_ZI_HOUR);
		expect(chart).toMatchObject({ 八字: { 四柱: "庚午 壬午 壬子 庚子", 日主: "壬" } });
		expect(await payloadOf("getBaziChart", { ...LATE_ZI_HOUR, dayBoundary: "23:00" })).toEqual(
			chart,
		);
	});

	test("00:00 keeps a late 子时 birth on its own date", async () => {
		const chart = await payloadOf("getBaziChart", { ...LATE_ZI_HOUR, dayBoundary: "00:00" });
		expect(chart).toMatchObject({ 八字: { 四柱: "庚午 壬午 辛亥 庚子", 日主: "辛" } });
	});

	test("00:00 changes nothing before 23:00", async () => {
		const evening = { ...LATE_ZI_HOUR, hour: 22 };
		expect(await payloadOf("getBaziChart", { ...evening, dayBoundary: "00:00" })).toEqual(
			await payloadOf("getBaziChart", evening),
		);
	});

	test("rejects any other time", async () => {
		const result = await callTool("getBaziChart", { ...LATE_ZI_HOUR, dayBoundary: "22:00" });
		expect(result.isError).toBe(true);
	});
});
