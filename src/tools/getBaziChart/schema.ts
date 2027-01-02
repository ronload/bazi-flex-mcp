import { z } from "zod";
import { MAX_LIUNIAN_YEARS } from "../shared/request.js";
import { utcOffsetInput } from "../shared/utcOffset.js";
import { DAY_BOUNDARIES } from "./lib/dayBoundary.js";

export const inputShape = {
	year: z.number().int().describe("Gregorian year of birth"),
	month: z.number().int().min(1).max(12).describe("Gregorian month (1-12)"),
	day: z.number().int().min(1).max(31).describe("Gregorian day of month"),
	hour: z.number().int().min(0).max(23).describe("Hour of birth (0-23)"),
	minute: z.number().int().min(0).max(59).default(0).describe("Minute of birth (0-59)"),
	gender: z.union([z.literal(0), z.literal(1)]).describe("0 = female, 1 = male"),
	city: z
		.string()
		.optional()
		.describe("Birth city (Chinese name preferred); enables true-solar-time correction"),
	longitude: z.number().optional().describe("Birth longitude in degrees east"),
	latitude: z.number().optional().describe("Birth latitude in degrees north"),
	utcOffset: utcOffsetInput.describe(
		"UTC offset in hours of the clock the birth time was read from, e.g. 8 for anywhere in China (6 if a Xinjiang birth was recorded in local Urumqi time), 5.5 for India. Include daylight saving if it was in force at birth (New York in July: -4; China in the summers of 1986 to 1991: 9). ALWAYS pass it together with longitude/latitude: without a known `city` the offset is guessed from longitude, which is wrong for western China and many other places. With a known `city` it defaults to that city's present-day standard offset, so pass it only when the clock differed at birth, e.g. 7.5 for Singapore and Malaysia before 1982. Used for true-solar-time correction and for placing the birth against the solar terms, so it matters for births outside UTC+8 even when no location is given: without `city`, coordinates or `utcOffset` the clock is assumed to be UTC+8.",
	),
	dayBoundary: z
		.enum(DAY_BOUNDARIES)
		.optional()
		.describe(
			"When the day pillar moves on to the next day: '23:00' (default) or '00:00'. A difference between schools that only affects births between 23:00 and midnight. Set it ONLY when the user brings it up themselves, e.g. asks for 早子时/晚子时 or for the day to change at midnight. Otherwise leave it out, and do not ask the user about it.",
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
