import { describe, expect, test } from "bun:test";
import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { z } from "zod";
import { createServer } from "../../mcp/server.js";

const toolResult = z.object({
	isError: z.boolean().optional(),
	content: z.array(z.object({ type: z.literal("text"), text: z.string() })).min(1),
});

const chartPayload = z.object({
	真太阳时: z.object({ 修正分钟: z.number() }).optional(),
	八字: z.object({ 四柱: z.string() }),
});

async function callGetBaziChart(args: Record<string, unknown>) {
	const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();
	const server = createServer();
	const client = new Client({ name: "test", version: "0.0.0" });
	await Promise.all([server.connect(serverTransport), client.connect(clientTransport)]);
	try {
		return toolResult.parse(await client.callTool({ name: "getBaziChart", arguments: args }));
	} finally {
		await client.close();
	}
}

async function chartOf(args: Record<string, unknown>) {
	const result = await callGetBaziChart(args);
	return chartPayload.parse(JSON.parse(result.content[0]?.text ?? ""));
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

	test("places the birth against 立春 even without a location", async () => {
		const evening = { year: 2000, month: 2, day: 4, hour: 20, gender: 1 };
		const newYork = await chartOf({ ...evening, utcOffset: -5 });
		expect(newYork.真太阳时).toBeUndefined();
		expect(newYork.八字.四柱).toBe("庚辰 戊寅 壬辰 庚戌");
		expect((await chartOf(evening)).八字.四柱).toBe("己卯 丁丑 壬辰 庚戌");
	});

	test("rejects an offset no clock has ever used", async () => {
		expect((await callGetBaziChart({ ...KASHGAR, utcOffset: 120 })).isError).toBe(true);
	});
});
