import { type BirthClockReport, resolveBirthClock } from "./birthClock.js";
import { type BaziChart, buildBaziChart } from "./calendar/chart.js";
import type { Sect } from "./calendar/sect.js";
import { formatMinutePrecision, secondsBefore } from "./lib/datetime.js";
import { type ClockDateTime, calcSolarTimeInfo, type SolarTimeInfo } from "./lib/solarTime.js";

export interface GetBaziChartInput {
	year: number;
	month: number;
	/** 1-12 */
	day: number;
	hour: number;
	minute?: number;
	/** 0 = 女, 1 = 男 */
	gender: 0 | 1;
	/** Chinese city name, resolved through the built-in coordinate cache. */
	city?: string;
	longitude?: number;
	latitude?: number;
	/** Only takes effect when a city or longitude/latitude pair is given. */
	useTrueSolarTime?: boolean;
	/**
	 * IANA time zone of the birthplace. Defaults to the named city's. Supplies the
	 * offset in force at the birth and takes daylight saving off the hour pillar.
	 */
	timeZone?: string;
	/**
	 * The standard meridian (°E) of the clock the birth time was read from, i.e.
	 * its UTC offset × 15. Only for a clock that was not on the official time of
	 * the place, because it overrides both `timeZone` and the city. With neither
	 * of those, bare coordinates fall back to the nearest multiple of 15°, which is
	 * wrong wherever a clock does not follow its longitude, and no location at all
	 * falls back to UTC+8.
	 */
	standardMeridian?: number;
	sect?: Sect;
}

export interface TrueSolarTime {
	钟表时间: string;
	真太阳时: string;
	修正分钟: number;
	时辰: string | undefined;
	时辰索引: number;
}

export interface GetBaziChartOutput {
	输入: {
		公历: string;
		性别: "男" | "女";
		城市?: string;
		经度?: number;
		纬度?: number;
	};
	出生时钟?: BirthClockReport;
	真太阳时?: TrueSolarTime;
	八字: BaziChart;
}

const COORDINATE_DECIMALS = 4;

function roundCoordinate(value: number): number {
	const factor = 10 ** COORDINATE_DECIMALS;
	return Math.round(value * factor) / factor;
}

export function getBaziChart(input: GetBaziChartInput): GetBaziChartOutput {
	const {
		year,
		month,
		day,
		hour,
		minute = 0,
		gender,
		city,
		longitude,
		latitude,
		useTrueSolarTime = true,
		timeZone,
		standardMeridian,
		sect,
	} = input;

	const clockDt: ClockDateTime = { year, month, day, hour, minute, second: 0 };
	const hasLocation = (longitude !== undefined && latitude !== undefined) || !!city;

	const place = { city, lat: latitude, lon: longitude };
	const birthClock = resolveBirthClock(clockDt, { ...place, timeZone, standardMeridian });

	let solarDt = secondsBefore(clockDt, birthClock?.daylightSavingSeconds ?? 0);
	let info: SolarTimeInfo | undefined;
	let lat = hasLocation ? latitude : undefined;
	let lon = hasLocation ? longitude : undefined;

	if (useTrueSolarTime && hasLocation) {
		info = calcSolarTimeInfo(clockDt, {
			...place,
			standardMeridian: birthClock?.standardMeridian,
		});
		solarDt = info.solarDt;
		lat = info.lat;
		lon = info.lon;
	}

	return {
		输入: {
			公历: formatMinutePrecision(clockDt),
			性别: gender === 1 ? "男" : "女",
			...(city !== undefined ? { 城市: city } : {}),
			...(lon !== undefined ? { 经度: roundCoordinate(lon) } : {}),
			...(lat !== undefined ? { 纬度: roundCoordinate(lat) } : {}),
		},
		...(birthClock?.report !== undefined ? { 出生时钟: birthClock.report } : {}),
		...(info
			? {
					真太阳时: {
						钟表时间: formatMinutePrecision(info.clockDt),
						真太阳时: formatMinutePrecision(info.solarDt),
						修正分钟: info.correctionMinutes,
						时辰: info.shichenName,
						时辰索引: info.shichenIndex,
					},
				}
			: {}),
		八字: buildBaziChart({
			clockDt,
			standardMeridian: birthClock?.standardMeridian,
			solarDt,
			gender,
			sect,
		}),
	};
}
