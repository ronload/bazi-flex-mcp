import { z } from "zod";
import { timeZoneInput, utcOffsetInput } from "../shared/birthClock.js";

export const inputShape = {
	year: z.number().int().describe("Gregorian year of birth"),
	month: z.number().int().min(1).max(12).describe("Gregorian month (1-12)"),
	day: z.number().int().min(1).max(31).describe("Gregorian day of month"),
	gender: z.union([z.literal(0), z.literal(1)]).describe("0 = female, 1 = male"),
	timeZone: timeZoneInput.describe(
		"IANA time zone of the birthplace, e.g. 'Asia/Shanghai' for anywhere in China, 'America/New_York'. Pass it whenever the birthplace is known, even roughly. Past offsets and daylight saving are looked up from it for the birth date. A solar term often falls on a different calendar date abroad than in China, so without it a birth near a 節 can get the wrong 年柱/月柱 with no `节气歧义` to warn about it. Left out, the clock is assumed to be UTC+8 with no daylight saving.",
	),
	utcOffset: utcOffsetInput.describe(
		"UTC offset in hours of the clock at the birthplace. ONLY for a clock that was not on the official time of the place, e.g. 6 for a Xinjiang birth recorded in Xinjiang time. It overrides `timeZone` and turns off the daylight saving lookup, so leave it out in every other case.",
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
			"End year for the 流年 table. Years are 立春-bounded 干支年, not Gregorian years. Defaults to the 干支年 of referenceDate plus 3.",
		),
};
