/** One POST can batch many tool calls, so this also bounds the work a request can ask for. */
export const MAX_REQUEST_BYTES = 16 * 1024;
