import { z } from "zod";
import { timeZoneInput, utcOffsetInput } from "../shared/birthClock.js";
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
		.describe(
			"Birth city (Chinese name preferred); enables true-solar-time correction and looks up what its clocks showed at the time, daylight saving included",
		),
	longitude: z.number().optional().describe("Birth longitude in degrees east"),
	latitude: z.number().optional().describe("Birth latitude in degrees north"),
	timeZone: timeZoneInput.describe(
		"IANA time zone of the birthplace, e.g. 'Asia/Shanghai' for anywhere in China, 'Asia/Taipei', 'America/New_York'. Past offsets and daylight saving are looked up from it for the birth date, so give the birth time exactly as the clock showed it. ALWAYS pass it together with longitude/latitude: without it the offset is guessed from longitude, which is wrong for western China and many other places, and daylight saving is missed. Pass it as well when only the country or region is known. Not needed with a known `city`. Without `city`, coordinates or `timeZone` the clock is assumed to be UTC+8 with no daylight saving.",
	),
	utcOffset: utcOffsetInput.describe(
		"UTC offset in hours of the clock the birth time was read from. ONLY for a clock that was not on the official time of the place, e.g. 6 for a Xinjiang birth recorded in Xinjiang time, or to pick the other reading when `出生时钟.钟面异常` is 重复. It overrides `city` and `timeZone` and turns off the daylight saving lookup, so leave it out in every other case.",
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
			"End year for the 流年 table. Years are 立春-bounded 干支年, not Gregorian years. Defaults to the 干支年 of referenceDate plus 3.",
		),
};
