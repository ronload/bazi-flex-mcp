import { StreamableHTTPTransport } from "@hono/mcp";
import { Hono } from "hono";
import { bodyLimit } from "hono/body-limit";
import { createServer } from "../mcp/server.js";
import { MAX_REQUEST_BYTES } from "./requestLimit.js";

const app = new Hono();

app.get("/health", (c) => c.text("ok"));

app.all("/mcp", bodyLimit({ maxSize: MAX_REQUEST_BYTES }), async (c) => {
	const server = createServer();
	const transport = new StreamableHTTPTransport();
	await server.connect(transport);
	return transport.handleRequest(c);
});

export default app;
