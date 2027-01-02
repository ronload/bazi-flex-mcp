import { type CityLocation, findLocation, getLocation } from "./lib/cityCache.js";
import type { ClockDateTime } from "./lib/solarTime.js";
import { type ClockAnomaly, readZoneClock } from "./timeZone.js";

const SECONDS_PER_DEGREE = 240;
const SECONDS_PER_HOUR = 3600;
const SECONDS_PER_MINUTE = 60;
const DEGREES_PER_HOUR = 15;
const OFFSET_DECIMALS = 4;

const CHINA_TIME_ZONE = "Asia/Shanghai";
const CHINA_STANDARD_MERIDIAN = 120;

/**
 * Up to 1949 the zone records the clocks of Shanghai alone, Japanese wartime
 * hours included. The rest of the mainland kept other times, which the time zone
 * database leaves out as unknown.
 */
const CHINA_TIME_ZONE_IS_NATIONAL_FROM = 1950;
const SHANGHAI: CityLocation | undefined = findLocation("上海");

export interface BirthClockOptions {
	city?: string;
	lat?: number;
	lon?: number;
	/** IANA name. Gives the offset in force at the birth, daylight saving included. */
	timeZone?: string;
	/** °E, i.e. the UTC offset × 15. Overrides everything else. */
	standardMeridian?: number;
}

/** What the birth clock was showing. Only known when its time zone is. */
export interface BirthClockReport {
	时区: string;
	UTC偏移: number;
	夏令时分钟: number;
	/** Only on the nights a clock was changed. */
	钟面异常?: ClockAnomaly;
}

export interface BirthClock {
	standardMeridian: number;
	/** How much of the offset is daylight saving, which no school counts as part of the hour. */
	daylightSavingSeconds: number;
	report?: BirthClockReport;
}

export function nearestHourMeridian(longitude: number): number {
	return Math.round(longitude / DEGREES_PER_HOUR) * DEGREES_PER_HOUR;
}

function clockOnMeridian(standardMeridian: number): BirthClock {
	return { standardMeridian, daylightSavingSeconds: 0 };
}

function roundOffset(hours: number): number {
	const factor = 10 ** OFFSET_DECIMALS;
	return Math.round(hours * factor) / factor;
}

function clockInZone(
	timeZone: string,
	clockDt: ClockDateTime,
	location?: CityLocation,
): BirthClock {
	const isOutsideRecord =
		timeZone === CHINA_TIME_ZONE &&
		clockDt.year < CHINA_TIME_ZONE_IS_NATIONAL_FROM &&
		location !== SHANGHAI;
	if (isOutsideRecord) return clockOnMeridian(CHINA_STANDARD_MERIDIAN);

	const { offsetSeconds, daylightSavingSeconds, anomaly } = readZoneClock(timeZone, clockDt);
	return {
		standardMeridian: offsetSeconds / SECONDS_PER_DEGREE,
		daylightSavingSeconds,
		report: {
			时区: timeZone,
			UTC偏移: roundOffset(offsetSeconds / SECONDS_PER_HOUR),
			夏令时分钟: daylightSavingSeconds / SECONDS_PER_MINUTE,
			...(anomaly !== undefined ? { 钟面异常: anomaly } : {}),
		},
	};
}

/**
 * The clock a birth time was read from: the caller's meridian or time zone, else
 * the named city's, else a guess from the coordinates. Undefined when nothing is
 * given at all. A city nothing is known about throws, because treating it as no
 * location would put the birth on the UTC+8 clock without a word.
 */
export function resolveBirthClock(
	clockDt: ClockDateTime,
	options: BirthClockOptions,
): BirthClock | undefined {
	const { city, lat, lon, timeZone, standardMeridian } = options;
	if (standardMeridian !== undefined) return clockOnMeridian(standardMeridian);

	const known = city ? findLocation(city) : undefined;
	if (timeZone !== undefined) return clockInZone(timeZone, clockDt, known);
	if (known !== undefined) return clockInZone(known[2], clockDt, known);
	if (lat !== undefined && lon !== undefined) return clockOnMeridian(nearestHourMeridian(lon));
	if (!city) return undefined;

	const fallback = getLocation(city);
	return clockInZone(fallback[2], clockDt, fallback);
}
