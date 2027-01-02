import type { ClockDateTime } from "./lib/solarTime.js";

const MS_PER_SECOND = 1000;
const MS_PER_DAY = 86_400_000;

/** Finer than the shortest summer time and wide enough to reach both ends of the longest. */
const TRANSITION_SEARCH_STEP_DAYS = 15;
const TRANSITION_SEARCH_DAYS = 360;

/** A clock set back shows one hour twice. A clock set forward skips one. */
export type ClockAnomaly = "重复" | "不存在";

export interface ZoneReading {
	offsetSeconds: number;
	daylightSavingSeconds: number;
	anomaly?: ClockAnomaly;
}

type OffsetReader = (epochMs: number) => number;

/** `Date.UTC` reads years below 100 as 19xx, so the year is set separately. */
function epochMsOf(wall: ClockDateTime): number {
	const date = new Date(0);
	date.setUTCFullYear(wall.year, wall.month - 1, wall.day);
	date.setUTCHours(wall.hour, wall.minute, wall.second ?? 0);
	return date.getTime();
}

export function isTimeZone(name: string): boolean {
	try {
		new Intl.DateTimeFormat("en-US", { timeZone: name });
		return true;
	} catch (error) {
		if (error instanceof RangeError) return false;
		throw error;
	}
}

function offsetReaderOf(timeZone: string): OffsetReader {
	const format = new Intl.DateTimeFormat("en-US", {
		timeZone,
		hourCycle: "h23",
		year: "numeric",
		month: "numeric",
		day: "numeric",
		hour: "numeric",
		minute: "numeric",
		second: "numeric",
	});
	return (epochMs) => {
		const fields = new Map<string, number>();
		for (const { type, value } of format.formatToParts(epochMs)) fields.set(type, Number(value));
		const field = (type: string): number => {
			const value = fields.get(type);
			if (value === undefined) throw new Error(`no ${type} in the clock reading of ${timeZone}`);
			return value;
		};
		const wallMs = epochMsOf({
			year: field("year"),
			month: field("month"),
			day: field("day"),
			hour: field("hour"),
			minute: field("minute"),
			second: field("second"),
		});
		return (wallMs - epochMs) / MS_PER_SECOND;
	};
}

function nearestOtherOffset(
	offsetAt: OffsetReader,
	epochMs: number,
	direction: 1 | -1,
): number | undefined {
	const current = offsetAt(epochMs);
	for (
		let days = TRANSITION_SEARCH_STEP_DAYS;
		days <= TRANSITION_SEARCH_DAYS;
		days += TRANSITION_SEARCH_STEP_DAYS
	) {
		const offset = offsetAt(epochMs + direction * days * MS_PER_DAY);
		if (offset !== current) return offset;
	}
	return undefined;
}

/**
 * `Intl` gives the offset but not whether it is daylight saving. A clock that was
 * moved ahead within the past year and moves back within the next one is on
 * daylight saving, while a clock that only moved once changed its time zone.
 */
function daylightSavingSecondsAt(offsetAt: OffsetReader, epochMs: number): number {
	const current = offsetAt(epochMs);
	const previous = nearestOtherOffset(offsetAt, epochMs, -1);
	const next = nearestOtherOffset(offsetAt, epochMs, 1);
	if (previous === undefined || next === undefined) return 0;
	return previous < current && next < current ? current - previous : 0;
}

function readingOn(offsetAt: OffsetReader, epochMs: number): ZoneReading {
	return {
		offsetSeconds: offsetAt(epochMs),
		daylightSavingSeconds: daylightSavingSecondsAt(offsetAt, epochMs),
	};
}

/**
 * Of a repeated hour the first pass is taken, and a skipped one is read on the
 * clock as it ran before the change. Both follow `Temporal`'s "compatible" rule.
 */
export function readZoneClock(timeZone: string, wall: ClockDateTime): ZoneReading {
	const offsetAt = offsetReaderOf(timeZone);
	const wallMs = epochMsOf(wall);
	const instantAt = (offsetSeconds: number) => wallMs - offsetSeconds * MS_PER_SECOND;
	const isShown = (offsetSeconds: number) => offsetAt(instantAt(offsetSeconds)) === offsetSeconds;

	const dayBefore = offsetAt(wallMs - MS_PER_DAY);
	const dayAfter = offsetAt(wallMs + MS_PER_DAY);
	const shownBefore = isShown(dayBefore);
	const shownAfter = isShown(dayAfter);

	const reading =
		shownAfter && !shownBefore
			? readingOn(offsetAt, wallMs + MS_PER_DAY)
			: readingOn(offsetAt, wallMs - MS_PER_DAY);
	if (!shownBefore && !shownAfter) return { ...reading, anomaly: "不存在" };
	if (shownBefore && shownAfter && dayBefore !== dayAfter) return { ...reading, anomaly: "重复" };
	return reading;
}
