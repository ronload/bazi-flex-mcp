import { getBaziChart } from "@bazi-flex/core";
import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { jsonToolResult, splitChartInput } from "../shared/handler.js";
import { toolDescriptionLines } from "./description.js";
import { enrichResult } from "./enrich.js";
import { inputShape } from "./schema.js";

export { toolDescriptionLines } from "./description.js";
export { enrichResult } from "./enrich.js";
export { computeDecisionAids } from "./lib/decisionAids.js";
export { computeLiunian } from "./lib/liunian.js";
export { computeTenGodStats } from "./lib/tenGodStats.js";
export { inputShape } from "./schema.js";

const DEGREES_PER_HOUR = 15;

function standardMeridianOf(utcOffset: number | undefined): number | undefined {
	return utcOffset === undefined ? undefined : utcOffset * DEGREES_PER_HOUR;
}

export function registerGetBaziChart(server: McpServer): void {
	server.registerTool(
		"getBaziChart",
		{
			title: "Get Bazi Chart (full time)",
			description: toolDescriptionLines.join("\n"),
			inputSchema: inputShape,
		},
		async ({ utcOffset, ...input }) => {
			const { coreInput, birth, req } = splitChartInput(input);
			const chart = getBaziChart({
				...coreInput,
				standardMeridian: standardMeridianOf(utcOffset),
			});
			return jsonToolResult(enrichResult(chart, birth, req));
		},
	);
}
