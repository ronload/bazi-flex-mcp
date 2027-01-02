/**
 * The three-pillar chart used to be produced by computing a full chart at a
 * placeholder 12:00 and stripping the hour pillar afterwards. It is now built
 * natively, so these tests pin what that switch was and was not allowed to move.
 *
 * On a day that carries no 節 the two paths must still agree exactly, down to
 * 神煞 and 起运日期: the window midpoint the native path uses as its reference
 * moment is 12:00 on those days. On a 節 day they deliberately disagree, and
 * `节气歧义` is what makes the disagreement legible.
 */

import { describe, expect, test } from "bun:test";
import { SolarDay, SolarTerm, type SolarTime } from "tyme4ts";
import { buildBaziChart, type ThreePillarChart } from "../src/calendar/chart.js";
import { termAmbiguityOf } from "../src/calendar/term.js";
import { getBaziChart } from "../src/getBaziChart.js";
import { getThreePillarChart } from "../src/getThreePillarChart.js";

const SWEEP_TIMEOUT_MS = 60_000;

const SWEEP_START_YEAR = 1950;
const SWEEP_END_YEAR = 2050;

/**
 * Sampling every 7th day rather than all of them keeps the equivalence sweep,
 * which builds two full charts per date, inside the timeout on a CI runner. 7 is
 * coprime with 60, so the sample still walks the whole 干支 day cycle.
 */
const EQUIVALENCE_SWEEP_STEP = 7;

function* sweepDays(step = 1): Generator<{ year: number; month: number; day: number }> {
	let index = 0;
	for (let year = SWEEP_START_YEAR; year <= SWEEP_END_YEAR; year++) {
		for (let month = 1; month <= 12; month++) {
			const daysInMonth = new Date(Date.UTC(year, month, 0)).getUTCDate();
			for (let day = 1; day <= daysInMonth; day++) {
				if (index++ % step === 0) yield { year, month, day };
			}
		}
	}
}

function fullChartAtNoon(date: { year: number; month: number; day: number }) {
	const noon = { ...date, hour: 12, minute: 0, second: 0 };
	return buildBaziChart({ clockDt: noon, solarDt: noon, gender: 1 });
}

describe("three-pillar chart", () => {
	test(
		"on a day with no 節 every shared field matches the noon full chart",
		() => {
			const divergences: string[] = [];
			const dayPillarsSeen = new Set<string>();
			for (const date of sweepDays(EQUIVALENCE_SWEEP_STEP)) {
				const solarDay = SolarDay.fromYmd(date.year, date.month, date.day);
				if (termAmbiguityOf(solarDay) !== null) continue;

				const native = getThreePillarChart({ ...date, gender: 1 }).八字;
				const full = fullChartAtNoon(date);
				const label = `${date.year}-${date.month}-${date.day}`;
				dayPillarsSeen.add(native.柱位详细.日柱.干支);

				const nativeShared = {
					日主: native.日主,
					生肖: native.生肖,
					年柱: native.柱位详细.年柱,
					月柱: native.柱位详细.月柱,
					日柱: native.柱位详细.日柱,
					起运: native.起运,
					起运日期: native.起运日期,
					大运: native.大运,
				};
				const fullShared = {
					日主: full.日主,
					生肖: full.生肖,
					年柱: full.柱位详细.年柱,
					月柱: full.柱位详细.月柱,
					日柱: full.柱位详细.日柱,
					起运: full.起运,
					起运日期: full.起运日期,
					大运: full.大运,
				};
				if (JSON.stringify(nativeShared) !== JSON.stringify(fullShared)) {
					divergences.push(label);
					if (divergences.length > 3) break;
				}
			}
			expect(divergences).toEqual([]);
		},
		SWEEP_TIMEOUT_MS,
	);

	test("五行分值 excludes the hour pillar, so it never equals the four-pillar score", () => {
		const native = getThreePillarChart({ year: 1990, month: 6, day: 15, gender: 1 }).八字;
		const full = fullChartAtNoon({ year: 1990, month: 6, day: 15 });
		expect(native.五行分值).not.toEqual(full.五行分值);
		const total = (["金", "木", "水", "火", "土"] as const).reduce(
			(sum, element) => sum + native.五行分值[element].分值,
			0,
		);
		// 3 stems at 1.0 plus each branch's hidden stems at 1.0 / 0.5 / 0.3.
		expect(total).toBeLessThanOrEqual(3 + 3 * 1.8);
	});

	test("刑冲合会 never mentions a relation the four-pillar chart does not have", () => {
		for (const date of [
			{ year: 1990, month: 6, day: 15 },
			{ year: 2002, month: 5, day: 17 },
			{ year: 1974, month: 11, day: 3 },
		]) {
			const native = getThreePillarChart({ ...date, gender: 1 }).八字;
			const full = fullChartAtNoon(date);
			for (const relation of native.刑冲合会.天干) {
				expect(full.刑冲合会.天干).toContain(relation);
			}
			for (const relation of native.刑冲合会.地支) {
				expect(full.刑冲合会.地支).toContain(relation);
			}
		}
	});

	test("hour-dependent fields are null and no placeholder hour leaks into the strings", () => {
		const chart = getThreePillarChart({ year: 2000, month: 2, day: 4, gender: 1 }).八字;
		expect(chart.命宫).toBeNull();
		expect(chart.身宫).toBeNull();
		expect(chart.胎元).toBeNull();
		expect(chart.胎息).toBeNull();
		expect(chart.三柱.split(" ")).toHaveLength(3);
		expect(chart.农历).toBe("农历己卯年十二月廿九");
		expect(chart.柱位详细).not.toHaveProperty("时柱");
	});
});

describe("节气歧义", () => {
	test("is null exactly on the days that carry no 節", () => {
		expect(
			getThreePillarChart({ year: 2000, month: 2, day: 5, gender: 1 }).八字.节气歧义,
		).toBeNull();

		const ambiguity = getThreePillarChart({ year: 2000, month: 2, day: 4, gender: 1 }).八字
			.节气歧义;
		expect(ambiguity).not.toBeNull();
		expect(ambiguity?.节气).toBe("立春");
		expect(ambiguity?.影响).toEqual(["年柱", "月柱"]);
		expect(ambiguity?.此刻之前).toEqual({ 年柱: "己卯", 月柱: "丁丑" });
		expect(ambiguity?.此刻之后).toEqual({ 年柱: "庚辰", 月柱: "戊寅" });
	});

	test(
		"此刻之后 is always what the chart reports, and 此刻之前 is what a midnight birth gets",
		() => {
			const divergences: string[] = [];
			for (const date of sweepDays()) {
				const solarDay = SolarDay.fromYmd(date.year, date.month, date.day);
				const ambiguity = termAmbiguityOf(solarDay);
				if (ambiguity === null) continue;

				const chart = getThreePillarChart({ ...date, gender: 1 }).八字;
				const startOfDay = { ...date, hour: 0, minute: 0, second: 0 };
				const midnight = buildBaziChart({
					clockDt: startOfDay,
					solarDt: startOfDay,
					gender: 1,
				});
				const label = `${date.year}-${date.month}-${date.day}`;
				if (
					chart.柱位详细.年柱.干支 !== ambiguity.此刻之后.年柱 ||
					chart.柱位详细.月柱.干支 !== ambiguity.此刻之后.月柱 ||
					midnight.柱位详细.年柱.干支 !== ambiguity.此刻之前.年柱 ||
					midnight.柱位详细.月柱.干支 !== ambiguity.此刻之前.月柱
				) {
					divergences.push(label);
					if (divergences.length > 3) break;
				}
			}
			expect(divergences).toEqual([]);
		},
		SWEEP_TIMEOUT_MS,
	);
});

describe("日柱歧义", () => {
	function dayPillarAt(date: ReturnType<typeof dateOf>, hour: number, minute: number) {
		const { 柱位详细, 日主 } = getBaziChart({ ...date, hour, minute, gender: 1 }).八字;
		return { 日柱: 柱位详细.日柱.干支, 日主 };
	}

	test("both sides are what the full chart gives around 23:00, on each of the 60 day pillars", () => {
		const seen = new Set<string>();
		let day = SolarDay.fromYmd(1999, 12, 1);
		for (let i = 0; i < 60; i++) {
			const date = dateOf(day);
			const { 日柱歧义, 柱位详细, 日主 } = getThreePillarChart({ ...date, gender: 1 }).八字;
			expect(日柱歧义.此刻之前).toEqual({ 日柱: 柱位详细.日柱.干支, 日主 });
			expect(日柱歧义.此刻之前).toEqual(dayPillarAt(date, 22, 59));
			expect(日柱歧义.此刻之后).toEqual(dayPillarAt(date, 23, 0));
			seen.add(日柱歧义.此刻之前.日柱);
			day = day.next(1);
		}
		expect(seen.size).toBe(60);
	});
});

describe("on the birthplace clock", () => {
	const NEW_YORK = -75;

	test("立春 1952 is on February 4 in 纽约 and February 5 in 北京", () => {
		const onThe4th = { year: 1952, month: 2, day: 4, gender: 1 } as const;
		const onThe5th = { ...onThe4th, day: 5 };

		expect(getThreePillarChart(onThe4th).八字.节气歧义).toBeNull();
		expect(getThreePillarChart(onThe5th).八字.节气歧义?.时刻).toStartWith("1952-02-05T04:5");

		const there = { standardMeridian: NEW_YORK };
		expect(getThreePillarChart({ ...onThe4th, ...there }).八字.节气歧义).toMatchObject({
			节气: "立春",
			时刻: expect.stringMatching(/^1952-02-04T15:5/),
			此刻之前: { 年柱: "辛卯", 月柱: "辛丑" },
			此刻之后: { 年柱: "壬辰", 月柱: "壬寅" },
		});
		expect(getThreePillarChart({ ...onThe5th, ...there }).八字.节气歧义).toBeNull();
	});

	test("without a meridian the chart is the UTC+8 one", () => {
		for (const day of [3, 4, 5]) {
			const date = { year: 2000, month: 2, day, gender: 0 } as const;
			expect(getThreePillarChart({ ...date, standardMeridian: 120 })).toEqual(
				getThreePillarChart(date),
			);
		}
	});

	test(
		"every 節 is ambiguous on its local date only, and agrees with the full chart around it",
		() => {
			for (const utcOffset of [-12, -8, -5, 0, 5.5, 7, 8, 9, 14]) {
				const standardMeridian = utcOffset * 15;
				for (const year of [1912, 1952, 1988, 2000, 2024, 2060]) {
					for (const name of JIE_NAMES) {
						const local = SolarTerm.fromName(year, name)
							.getJulianDay()
							.getSolarTime()
							.next((utcOffset - 8) * 3600);
						const label = `${name} ${year} UTC${utcOffset}`;

						for (const offsetDays of [-1, 1]) {
							const neighbour = dateOf(local.getSolarDay().next(offsetDays));
							const partial = getThreePillarChart({ ...neighbour, gender: 1, standardMeridian });
							const noon = getBaziChart({
								...neighbour,
								hour: 12,
								gender: 1,
								standardMeridian,
							});
							expect([label, partial.八字.节气歧义]).toEqual([label, null]);
							expect([label, termSideOf(partial.八字)]).toEqual([label, termSideOf(noon.八字)]);
						}

						const date = dateOf(local.getSolarDay());
						const chart = getThreePillarChart({ ...date, gender: 1, standardMeridian }).八字;
						expect([label, chart.节气歧义?.节气, chart.节气歧义?.时刻.slice(11)]).toEqual([
							label,
							name,
							local.getName(),
						]);
						expect([label, chart.节气歧义?.此刻之前]).toEqual([
							label,
							fullPillarsAt(local.next(-60), standardMeridian),
						]);
						expect([label, chart.节气歧义?.此刻之后]).toEqual([
							label,
							fullPillarsAt(local.next(60), standardMeridian),
						]);
						const { 年柱, 月柱 } = chart.柱位详细;
						expect([label, { 年柱: 年柱.干支, 月柱: 月柱.干支 }]).toEqual([
							label,
							fullPillarsAt(local.next(60), standardMeridian),
						]);
					}
				}
			}
		},
		SWEEP_TIMEOUT_MS,
	);
});

const JIE_NAMES = "小寒 立春 惊蛰 清明 立夏 芒种 小暑 立秋 白露 寒露 立冬 大雪".split(" ");

function dateOf(day: SolarDay) {
	return { year: day.getYear(), month: day.getMonth(), day: day.getDay() };
}

function fullPillarsAt(local: SolarTime, standardMeridian: number) {
	const { 柱位详细 } = getBaziChart({
		...dateOf(local.getSolarDay()),
		hour: local.getHour(),
		minute: local.getMinute(),
		gender: 1,
		standardMeridian,
	}).八字;
	return { 年柱: 柱位详细.年柱.干支, 月柱: 柱位详细.月柱.干支 };
}

function termSideOf(
	chart: Pick<ThreePillarChart, "起运" | "起运日期" | "大运"> & {
		柱位详细: Pick<ThreePillarChart["柱位详细"], "年柱" | "月柱">;
	},
) {
	const { 起运, 起运日期, 大运 } = chart;
	return {
		年柱: chart.柱位详细.年柱.干支,
		月柱: chart.柱位详细.月柱.干支,
		起运,
		起运日期,
		大运,
	};
}
