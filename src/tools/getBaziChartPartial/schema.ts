import { z } from "zod";
import { MAX_LIUNIAN_YEARS } from "../shared/request.js";
import { utcOffsetInput } from "../shared/utcOffset.js";

export const inputShape = {
	year: z.number().int().describe("Gregorian year of birth"),
	month: z.number().int().min(1).max(12).describe("Gregorian month (1-12)"),
	day: z.number().int().min(1).max(31).describe("Gregorian day of month"),
	gender: z.union([z.literal(0), z.literal(1)]).describe("0 = female, 1 = male"),
	utcOffset: utcOffsetInput.describe(
		"UTC offset in hours of the clock at the birthplace on the birth date, including daylight saving if it was in force, e.g. -5 for New York in winter, -4 in summer, 9 for China in the summers of 1986 to 1991. Pass it whenever the birthplace is known to be outside UTC+8: a solar term often falls on a different calendar date there than in China, so without it a birth near a 節 can get the wrong 年柱/月柱 with no `节气歧义` to warn about it. Defaults to UTC+8.",
	),
	referenceDate: z
		.string()
		.regex(/^\d{4}-\d{1,2}-\d{1,2}$/)
		.optional()
		.describe(
			"Optional ISO date (YYYY-MM-DD). Accept this as an INPUT from the caller — pass it explicitly for historical reconstructions or hypothetical 'what if I looked at this chart at time T' queries. Defaults to system today when omitted. Controls which `八字.大运[].当前` is true and which `八字.流年[].当前` is true. Echoed back as `meta.referenceDateUsed`.",
		),
	liunianStart: z
		.number()
		.int()
		.optional()
		.describe(
			"Start year for the 流年 table. Years are 立春-bounded 干支年, not Gregorian years. Defaults to the 干支年 of referenceDate minus 3.",
		),
	liunianEnd: z
		.number()
		.int()
		.optional()
		.describe(
			`End year for the 流年 table. Years are 立春-bounded 干支年, not Gregorian years. Defaults to the 干支年 of referenceDate plus 3. One call covers at most ${MAX_LIUNIAN_YEARS} years, so pass liunianStart and liunianEnd together for a window far from referenceDate.`,
		),
};
