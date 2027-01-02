/**
 * 真太阳时 (True Solar Time) 计算 & 时辰映射。
 * Ported from shunshi/solar_time.py — identical formulas to guarantee parity.
 */

import { findLocation, getLocation } from './cityCache.js';

export const SHICHEN_NAMES = [
  '子时', '丑时', '寅时', '卯时', '辰时', '巳时',
  '午时', '未时', '申时', '酉时', '戌时', '亥时',
] as const;

/**
 * 小时/分钟 → 时辰索引 (0=子 ... 11=亥)
 * Matches shunshi/solar_time.py::hour_to_shichen_index.
 */
export function hourToShichenIndex(hour: number, minute: number = 0): number {
  const total = hour * 60 + minute;
  if (total >= 23 * 60 || total < 1 * 60) return 0; // 子时
  return Math.floor((hour + 1) / 2);
}

/**
 * 时差方程 (Equation of Time), 返回分钟数。
 * EOT(t) = 9.87·sin(2B) − 7.53·cos(B) − 1.5·sin(B), B = 2π(N−81)/365
 */
export function equationOfTime(dayOfYear: number): number {
  const B = (2 * Math.PI * (dayOfYear - 81)) / 365;
  return 9.87 * Math.sin(2 * B) - 7.53 * Math.cos(B) - 1.5 * Math.sin(B);
}

function dayOfYear(year: number, month: number, day: number): number {
  const start = Date.UTC(year, 0, 1);
  const cur = Date.UTC(year, month - 1, day);
  return Math.floor((cur - start) / 86400_000) + 1;
}

export interface ClockDateTime {
  year: number;
  month: number; // 1-12
  day: number;
  hour: number;
  minute: number;
  second?: number;
}

function nearestHourMeridian(longitude: number): number {
  return Math.round(longitude / 15) * 15;
}

/**
 * Measured the short way round. Tonga is at 175.2°W but keeps UTC+13, the clock
 * of 195°E: that is 9.8° apart, not 370.2° and a whole day.
 */
function degreesEastOf(meridian: number, longitude: number): number {
  const degrees = longitude - meridian;
  return degrees - 360 * Math.round(degrees / 360);
}

function meridianOfLocation(location: ReturnType<typeof getLocation>): number {
  return location[2] ?? nearestHourMeridian(location[1]);
}

/**
 * The meridian of the clock a birth time was read from: the caller's, else the
 * named city's, else a guess from the longitude. Undefined when no location is
 * given at all. A city nothing is known about throws, because treating it as no
 * location would put the birth on the UTC+8 clock without a word.
 */
export function resolveStandardMeridian(opts: {
  city?: string;
  lon?: number;
  standardMeridian?: number;
}): number | undefined {
  if (opts.standardMeridian !== undefined) return opts.standardMeridian;
  const known = opts.city ? findLocation(opts.city) : undefined;
  if (known !== undefined) return meridianOfLocation(known);
  if (opts.lon !== undefined) return nearestHourMeridian(opts.lon);
  return opts.city ? meridianOfLocation(getLocation(opts.city)) : undefined;
}

/**
 * 钟表时间 → 真太阳时。
 * standardMeridian 未指定时按经度四舍五入到 15° 倍数。
 */
export function trueSolarTime(
  dt: ClockDateTime,
  longitude: number,
  standardMeridian?: number,
): ClockDateTime {
  const sm = standardMeridian ?? nearestHourMeridian(longitude);
  const doy = dayOfYear(dt.year, dt.month, dt.day);
  const lngCorrection = degreesEastOf(sm, longitude) * 4; // 每 1° = 4 分钟
  const eot = equationOfTime(doy);
  const offsetMinutes = lngCorrection + eot;

  // 用 UTC 时间戳做加法，避免本地时区干扰
  const base = Date.UTC(
    dt.year, dt.month - 1, dt.day,
    dt.hour, dt.minute, dt.second ?? 0,
  );
  const shifted = new Date(base + offsetMinutes * 60_000);
  return {
    year: shifted.getUTCFullYear(),
    month: shifted.getUTCMonth() + 1,
    day: shifted.getUTCDate(),
    hour: shifted.getUTCHours(),
    minute: shifted.getUTCMinutes(),
    second: shifted.getUTCSeconds(),
  };
}

export interface SolarTimeInfo {
  lat: number;
  lon: number;
  clockDt: ClockDateTime;
  solarDt: ClockDateTime;
  shichenIndex: number;
  /** Undefined when the shichen index is out of range, which an invalid date reaches. */
  shichenName: string | undefined;
  correctionMinutes: number;
}

/**
 * 一次性计算真太阳时 + 时辰。等价于 shunshi/solar_time.py::calc_solar_time_info。
 * 至少提供 city 或 {lat, lon} 其一。
 *
 * `standardMeridian` (°E) — explicit override for the clock-time reference
 * meridian. Precedence: opts.standardMeridian > the named city's own meridian >
 * Math.round(longitude/15)*15. The last one is a guess that only coordinates
 * without a known city fall through to, and it is wrong wherever a country's
 * clock does not follow its longitude (western China, Singapore, Korea).
 */
export function calcSolarTimeInfo(
  dt: ClockDateTime,
  opts: {
    city?: string;
    lat?: number;
    lon?: number;
    standardMeridian?: number;
  },
): SolarTimeInfo {
  let lat = opts.lat;
  let lon = opts.lon;
  if (lat === undefined || lon === undefined) {
    if (!opts.city) {
      throw new Error('calcSolarTimeInfo requires either city or {lat, lon}');
    }
    const loc = getLocation(opts.city);
    lat = loc[0];
    lon = loc[1];
  }
  const sm = resolveStandardMeridian({ ...opts, lon });
  const clockDt: ClockDateTime = { ...dt, second: dt.second ?? 0 };
  const solarDt = trueSolarTime(clockDt, lon, sm);

  const clockMs = Date.UTC(
    clockDt.year, clockDt.month - 1, clockDt.day,
    clockDt.hour, clockDt.minute, clockDt.second ?? 0,
  );
  const solarMs = Date.UTC(
    solarDt.year, solarDt.month - 1, solarDt.day,
    solarDt.hour, solarDt.minute, solarDt.second ?? 0,
  );
  const correctionMinutes = Math.round((solarMs - clockMs) / 600) / 100; // 2 decimals, matches shunshi

  const idx = hourToShichenIndex(solarDt.hour, solarDt.minute);
  return {
    lat,
    lon,
    clockDt,
    solarDt,
    shichenIndex: idx,
    shichenName: SHICHEN_NAMES[idx],
    correctionMinutes,
  };
}
