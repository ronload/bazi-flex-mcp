import { Client } from "@modelcontextprotocol/sdk/client/index.js";
import { InMemoryTransport } from "@modelcontextprotocol/sdk/inMemory.js";
import { z } from "zod";
import { createServer } from "../../mcp/server.js";

const toolResult = z.object({
	isError: z.boolean().optional(),
	content: z.array(z.object({ type: z.literal("text"), text: z.string() })).min(1),
});

type ToolName = "getBaziChart" | "getBaziChartPartial";

export async function callTool(name: ToolName, args: Record<string, unknown>) {
	const [clientTransport, serverTransport] = InMemoryTransport.createLinkedPair();
	const server = createServer();
	const client = new Client({ name: "test", version: "0.0.0" });
	await Promise.all([server.connect(serverTransport), client.connect(clientTransport)]);
	try {
		return toolResult.parse(await client.callTool({ name, arguments: args }));
	} finally {
		await client.close();
	}
}

export async function payloadOf(name: ToolName, args: Record<string, unknown>): Promise<unknown> {
	const result = await callTool(name, args);
	const text = result.content[0]?.text ?? "";
	if (result.isError) throw new Error(`${name} failed: ${text}`);
	return JSON.parse(text);
}
