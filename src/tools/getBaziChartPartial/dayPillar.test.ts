import { expect, test } from "bun:test";
import { payloadOf } from "../shared/testClient.js";

test("getBaziChartPartial says what the day pillar becomes after 23:00", async () => {
	const chart = await payloadOf("getBaziChartPartial", {
		year: 1990,
		month: 6,
		day: 15,
		gender: 1,
	});
	expect(chart).toMatchObject({
		八字: {
			三柱: "庚午 壬午 辛亥",
			日主: "辛",
			日柱歧义: {
				时刻: "1990-06-15T23:00:00",
				此刻之前: { 日柱: "辛亥", 日主: "辛" },
				此刻之后: { 日柱: "壬子", 日主: "壬" },
			},
		},
	});
});
