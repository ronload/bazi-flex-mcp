import { getThreePillarChart } from "@bazi-flex/core";
import type { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { jsonToolResult, splitChartInput } from "../shared/handler.js";
import { standardMeridianOf } from "../shared/utcOffset.js";
import { toolDescriptionLines } from "./description.js";
import { enrichPartialResult } from "./enrich.js";
import { inputShape } from "./schema.js";

export { toolDescriptionLines } from "./description.js";
export { enrichPartialResult } from "./enrich.js";
export { inputShape } from "./schema.js";

export function registerGetBaziChartPartial(server: McpServer): void {
	server.registerTool(
		"getBaziChartPartial",
		{
			title: "Get Bazi Chart (no hour)",
			description: toolDescriptionLines.join("\n"),
			inputSchema: inputShape,
		},
		async ({ utcOffset, ...input }) => {
			const { coreInput, birth, req } = splitChartInput(input);
			const chart = getThreePillarChart({
				...coreInput,
				standardMeridian: standardMeridianOf(utcOffset),
			});
			return jsonToolResult(enrichPartialResult(chart, birth, req));
		},
	);
}
