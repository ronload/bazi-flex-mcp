import { describe, expect, test } from "bun:test";
import * as workerEntry from "./http.js";
import { MAX_REQUEST_BYTES } from "./requestLimit.js";

const app = workerEntry.default;

const birth = { year: 1995, month: 6, day: 15, hour: 13, minute: 30, gender: 1, city: "成都" };

function toolCall(args: object): string {
	return JSON.stringify({
		jsonrpc: "2.0",
		id: 1,
		method: "tools/call",
		params: { name: "getBaziChart", arguments: args },
	});
}

function post(body: string) {
	return app.request("/mcp", {
		method: "POST",
		headers: {
			"content-type": "application/json",
			accept: "application/json, text/event-stream",
		},
		body,
	});
}

test("the Worker entry exports only its handler, because workerd refuses to start otherwise", () => {
	expect(Object.keys(workerEntry)).toEqual(["default"]);
});

describe("/mcp", () => {
	test("answers a tool call", async () => {
		const res = await post(toolCall(birth));
		expect(res.status).toBe(200);
		expect(await res.text()).toContain("乙亥 壬午 丁丑 丙午");
	});

	test("accepts a body of exactly the limit and rejects one byte more", async () => {
		const call = toolCall(birth);
		const atLimit = call + " ".repeat(MAX_REQUEST_BYTES - Buffer.byteLength(call));
		expect((await post(atLimit)).status).toBe(200);
		expect((await post(`${atLimit} `)).status).toBe(413);
	});

	test("returns an error instead of an oversized 流年 table", async () => {
		const res = await post(toolCall({ ...birth, liunianStart: 1, liunianEnd: 1_000_000 }));
		const body = await res.text();
		expect(body).toContain('"isError":true');
		expect(body.length).toBeLessThan(1000);
	});
});
