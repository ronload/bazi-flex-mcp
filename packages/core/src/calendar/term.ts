import type { SixtyCycle, SolarDay, SolarTime } from "tyme4ts";
import { formatDate, pad2 } from "../lib/datetime.js";
import { secondsAfter, type TwoClockInstant, twoClockInstantOf } from "./twoClockInstant.js";

export interface TermSplitPillars {
	年柱: string;
	月柱: string;
}

/**
 * A 節 splits its own day: births before the exact moment carry the previous
 * month's pillars. With no birth hour the answer is genuinely undetermined, so
 * both sides are reported rather than one being guessed.
 */
export interface TermAmbiguity {
	节气: string;
	/** Read from the birth clock. */
	时刻: string;
	影响: string[];
	此刻之前: TermSplitPillars;
	此刻之后: TermSplitPillars;
}

const SECONDS_PER_DAY = 86400;

interface TermPillars {
	年柱: SixtyCycle;
	月柱: SixtyCycle;
}

interface JieOnDate {
	name: string;
	at: TwoClockInstant;
	secondsIntoDay: number;
}

function toIso(time: SolarTime): string {
	const day = time.getSolarDay();
	const date = formatDate(day.getYear(), day.getMonth(), day.getDay());
	return `${date}T${pad2(time.getHour())}:${pad2(time.getMinute())}:${pad2(time.getSecond())}`;
}

function startOfDay(day: SolarDay, standardMeridian: number | undefined): TwoClockInstant {
	return twoClockInstantOf(
		{ year: day.getYear(), month: day.getMonth(), day: day.getDay(), hour: 0, minute: 0 },
		standardMeridian,
	);
}

function lastSecondOfDay(dayStart: TwoClockInstant): TwoClockInstant {
	return secondsAfter(dayStart, SECONDS_PER_DAY - 1);
}

export function termPillarsAt(instant: TwoClockInstant): TermPillars {
	const eightChar = instant.onTermClock.getLunarHour().getEightChar();
	return { 年柱: eightChar.getYear(), 月柱: eightChar.getMonth() };
}

function splitPillarsAt(instant: TwoClockInstant): TermSplitPillars {
	const { 年柱, 月柱 } = termPillarsAt(instant);
	return { 年柱: 年柱.toString(), 月柱: 月柱.toString() };
}

function jieDuring(dayStart: TwoClockInstant): JieOnDate | undefined {
	const term = lastSecondOfDay(dayStart).onTermClock.getTerm();
	if (!term.isJie()) return undefined;
	const secondsIntoDay = term.getJulianDay().getSolarTime().subtract(dayStart.onTermClock);
	if (secondsIntoDay < 0) return undefined;
	return { name: term.getName(), at: secondsAfter(dayStart, secondsIntoDay), secondsIntoDay };
}

function affectedPillars(before: TermSplitPillars, after: TermSplitPillars): string[] {
	const affected: string[] = [];
	if (before.年柱 !== after.年柱) affected.push("年柱");
	if (before.月柱 !== after.月柱) affected.push("月柱");
	return affected;
}

/**
 * The pillars a whole date is given when the hour is unknown: those in force as
 * the date ends at the birthplace, so a 節 claims the entire day it falls on.
 */
export function dayTermPillars(day: SolarDay, standardMeridian?: number): TermPillars {
	return termPillarsAt(lastSecondOfDay(startOfDay(day, standardMeridian)));
}

export function termAmbiguityOf(day: SolarDay, standardMeridian?: number): TermAmbiguity | null {
	const jie = jieDuring(startOfDay(day, standardMeridian));
	if (jie === undefined) return null;
	const before = splitPillarsAt(secondsAfter(jie.at, -1));
	const after = splitPillarsAt(jie.at);
	return {
		节气: jie.name,
		时刻: toIso(jie.at.onBirthClock),
		影响: affectedPillars(before, after),
		此刻之前: before,
		此刻之后: after,
	};
}

/**
 * The window the day-granular pillars actually describe: after a 節, only the
 * part of the day that follows it. Its midpoint is the reference moment for
 * anything that needs one, which keeps 大运 direction agreeing with 年柱 on the
 * days where the 節 lands after noon.
 */
export function midpointOfPillarWindow(day: SolarDay, standardMeridian?: number): TwoClockInstant {
	const dayStart = startOfDay(day, standardMeridian);
	const windowStart = jieDuring(dayStart)?.secondsIntoDay ?? 0;
	return secondsAfter(dayStart, windowStart + Math.floor((SECONDS_PER_DAY - windowStart) / 2));
}
