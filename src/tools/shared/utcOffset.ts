import { z } from "zod";

const DEGREES_PER_HOUR = 15;

export const utcOffsetInput = z.number().min(-12).max(14).optional();

export function standardMeridianOf(utcOffset: number | undefined): number | undefined {
	return utcOffset === undefined ? undefined : utcOffset * DEGREES_PER_HOUR;
}
