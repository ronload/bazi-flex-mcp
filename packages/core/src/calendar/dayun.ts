import {
	ChildLimit,
	DefaultChildLimitProvider,
	type Gender,
	type HeavenStem,
	type SolarTime,
} from "tyme4ts";
import { findGanRelations } from "../lib/relations.js";
import { hiddenTenStarsOf, mainStarOf, voidBranchString } from "./pillar.js";
import type { TwoClockInstant } from "./twoClockInstant.js";

const DECADE_FORTUNE_COUNT = 9;

const YEARS_PER_DECADE = 10;

export interface DayunEntry {
	起始年龄: number;
	结束年龄: number;
	起始年份: number;
	结束年份: number;
	干支: string;
	天干: string;
	地支: string;
	天干五行: string;
	纳音: string;
	主星: string;
	藏干十神: string[];
	自坐: string;
	星运: string;
	空亡: string;
	日主关系: string;
	当前: boolean;
}

export interface Dayun {
	起运: string;
	起运日期: string;
	大运: DayunEntry[];
}

function dayMasterRelation(dayMaster: HeavenStem, fortuneStem: HeavenStem): string {
	const me = dayMaster.toString();
	const other = fortuneStem.toString();
	if (me === other) return "";
	return findGanRelations([me, other], true, ["日主", "大运"]).join(",");
}

/**
 * The distance to the 節 has to be measured on the term clock, but 起运日期, 虚岁
 * and the decade years are dates at the birthplace, so they count from there.
 */
function onsetAtBirthplace(onBirthClock: SolarTime, distance: ChildLimit): SolarTime {
	return new DefaultChildLimitProvider()
		.next(
			onBirthClock,
			distance.getYearCount(),
			distance.getMonthCount(),
			distance.getDayCount(),
			distance.getHourCount(),
			distance.getMinuteCount(),
			0,
		)
		.getEndTime();
}

export function buildDayun(
	birth: TwoClockInstant,
	gender: Gender,
	dayMaster: HeavenStem,
	currentYear: number = new Date().getFullYear(),
): Dayun {
	const childLimit = ChildLimit.fromSolarTime(birth.onTermClock, gender);
	const onset = onsetAtBirthplace(birth.onBirthClock, childLimit);
	const firstYear = onset.getYear();
	const firstAge = firstYear - birth.onBirthClock.getYear() + 1;
	const 大运: DayunEntry[] = [];

	let fortune = childLimit.getStartDecadeFortune();
	for (let index = 0; index < DECADE_FORTUNE_COUNT; index++) {
		const cycle = fortune.getSixtyCycle();
		const stem = cycle.getHeavenStem();
		const branch = cycle.getEarthBranch();
		const startAge = firstAge + index * YEARS_PER_DECADE;
		const startYear = firstYear + index * YEARS_PER_DECADE;
		const endYear = startYear + YEARS_PER_DECADE - 1;

		大运.push({
			起始年龄: startAge,
			结束年龄: startAge + YEARS_PER_DECADE - 1,
			起始年份: startYear,
			结束年份: endYear,
			干支: cycle.toString(),
			天干: stem.toString(),
			地支: branch.toString(),
			天干五行: stem.getElement().toString(),
			纳音: cycle.getSound().toString(),
			主星: mainStarOf(cycle, dayMaster),
			藏干十神: hiddenTenStarsOf(cycle, dayMaster),
			自坐: stem.getTerrain(branch).toString(),
			星运: dayMaster.getTerrain(branch).toString(),
			空亡: voidBranchString(cycle),
			日主关系: dayMasterRelation(dayMaster, stem),
			当前: currentYear >= startYear && currentYear <= endYear,
		});
		fortune = fortune.next(1);
	}

	return {
		起运: `${childLimit.getYearCount()}年${childLimit.getMonthCount()}月${childLimit.getDayCount()}日起运`,
		起运日期: `${onset.getYear()}-${onset.getMonth()}-${onset.getDay()}`,
		大运,
	};
}
