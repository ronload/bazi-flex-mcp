import type { CallToolResult } from "@modelcontextprotocol/sdk/types.js";
import { standardMeridianOf } from "./birthClock.js";
import type { BirthDate } from "./pillars.js";
import {
	type ChartRequestParams,
	type ResolvedChartRequest,
	resolveChartRequest,
} from "./request.js";

interface ChartToolInput extends ChartRequestParams {
	year: number;
	month: number;
	day: number;
	utcOffset?: number | undefined;
}

interface SplitChartInput<I> {
	coreInput: Omit<I, keyof ChartRequestParams | "utcOffset"> & {
		standardMeridian: number | undefined;
	};
	birth: BirthDate;
	req: ResolvedChartRequest;
}

/** Separates the presentation-only params from what the calculation core takes, in its terms. */
export function splitChartInput<I extends ChartToolInput>(input: I): SplitChartInput<I> {
	const { referenceDate, liunianStart, liunianEnd, utcOffset, ...rest } = input;
	return {
		coreInput: { ...rest, standardMeridian: standardMeridianOf(utcOffset) },
		birth: { year: input.year, month: input.month, day: input.day },
		req: resolveChartRequest({ referenceDate, liunianStart, liunianEnd }),
	};
}

const JSON_INDENT = 2;

export function jsonToolResult(payload: unknown): CallToolResult {
	return { content: [{ type: "text", text: JSON.stringify(payload, null, JSON_INDENT) }] };
}
