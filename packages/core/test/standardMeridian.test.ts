import { describe, expect, test } from "bun:test";
import { resolveBirthClock } from "../src/birthClock.js";
import { getBaziChart } from "../src/getBaziChart.js";
import { CITY_CACHE } from "../src/lib/cityCache.js";
import { calcSolarTimeInfo } from "../src/lib/solarTime.js";

const DEGREES_PER_HOUR = 15;

const FALLBACK_KEY = "默认";

const NOON = { year: 1995, month: 6, day: 15, hour: 12, minute: 0 };
const JANUARY_NOON = { ...NOON, month: 1 };

/**
 * Present-day standard UTC offsets, taken from the IANA time zone database rather
 * than derived from the coordinates, so the table is not graded by its own rule.
 */
const CITIES_BY_UTC_OFFSET: ReadonlyMap<number, readonly string[]> = new Map([
	[-8, ["洛杉矶", "旧金山", "西雅图", "温哥华"]],
	[-6, ["芝加哥", "休斯顿"]],
	[-5, ["纽约", "波士顿", "华盛顿", "多伦多", "蒙特利尔"]],
	[0, ["伦敦"]],
	[1, ["巴黎", "法兰克福"]],
	[6.5, ["仰光"]],
	[7, ["曼谷", "清迈", "雅加达", "胡志明市", "河内", "金边"]],
	[
		8,
		[
			..."北京 上海 广州 深圳 杭州 南京 成都 重庆 武汉 西安 天津 苏州 长沙 郑州 青岛 大连".split(
				" ",
			),
			..."沈阳 哈尔滨 长春 济南 厦门 福州 昆明 贵阳 南宁 海口 合肥 太原 石家庄 兰州".split(" "),
			..."银川 西宁 拉萨 乌鲁木齐 呼和浩特 南昌 无锡 宁波 温州 鸡西".split(" "),
			..."香港 澳门 台北 高雄 台中 新加坡 吉隆坡 槟城 马尼拉 巴厘岛".split(" "),
		],
	],
	[
		9,
		[
			..."东京 大阪 京都 横滨 名古屋 福冈 札幌 神户 仙台 广岛".split(" "),
			..."首尔 釜山 仁川 大邱 光州 大田".split(" "),
		],
	],
	[10, ["悉尼", "墨尔本", "布里斯班"]],
]);

function coordinatesOf(city: string): { lat: number; lon: number } {
	const location = CITY_CACHE[city];
	if (location === undefined) throw new Error(`not in the city table: ${city}`);
	return { lat: location[0], lon: location[1] };
}

describe("standard meridian", () => {
	test("every city in the table has a verified UTC offset", () => {
		const verified = [...CITIES_BY_UTC_OFFSET.values()].flat().sort();
		const listed = Object.keys(CITY_CACHE).filter((city) => city !== FALLBACK_KEY);
		expect(verified).toEqual(listed.sort());
	});

	for (const [utcOffset, cities] of CITIES_BY_UTC_OFFSET) {
		test(`UTC${utcOffset >= 0 ? "+" : ""}${utcOffset} cities are on that clock outside daylight saving`, () => {
			for (const city of cities) {
				const meridians = [JANUARY_NOON, NOON].map(
					(dt) => resolveBirthClock(dt, { city })?.standardMeridian ?? Number.NaN,
				);
				expect([city, Math.min(...meridians)]).toEqual([city, utcOffset * DEGREES_PER_HOUR]);
			}
		});
	}

	test("成都 13:30 is 午时, because its clock runs an hour ahead of its sun", () => {
		const chart = getBaziChart({ ...NOON, hour: 13, minute: 30, gender: 1, city: "成都" });
		expect(chart.真太阳时?.真太阳时).toBe("1995-06-15 12:26");
		expect(chart.八字.四柱).toBe("乙亥 壬午 丁丑 丙午");
	});

	test("naming a known city keeps its clock when coordinates are passed as well", () => {
		for (const [city, listedAs] of [
			["成都", "成都"],
			["首爾", "首尔"],
		] as const) {
			const coordinates = coordinatesOf(listedAs);
			const both = calcSolarTimeInfo(NOON, { city, ...coordinates });
			const cityOnly = calcSolarTimeInfo(NOON, { city });
			const coordinatesOnly = calcSolarTimeInfo(NOON, coordinates);
			expect([city, both.correctionMinutes]).toEqual([city, cityOnly.correctionMinutes]);
			expect([city, both.correctionMinutes]).not.toEqual([city, coordinatesOnly.correctionMinutes]);
		}
	});

	test("an unknown city leaves the clock to be guessed from the coordinates", () => {
		const coordinates = coordinatesOf("成都");
		expect(calcSolarTimeInfo(NOON, { city: "成都市郊", ...coordinates })).toEqual(
			calcSolarTimeInfo(NOON, coordinates),
		);
	});

	test("an explicit meridian wins over the city's present-day one", () => {
		const today = calcSolarTimeInfo(NOON, { city: "新加坡" });
		const before1982 = calcSolarTimeInfo(NOON, { city: "新加坡", standardMeridian: 112.5 });
		expect(before1982.correctionMinutes - today.correctionMinutes).toBeCloseTo(30, 1);
	});

	test("a fallback city brings its own clock, whatever longitude came with it", () => {
		const fallback = { ...NOON, gender: 1, city: "默认城市" } as const;
		expect(getBaziChart({ ...fallback, longitude: -74 })).toEqual(getBaziChart(fallback));
	});

	test("an unknown city is rejected with true solar time off as well as on", () => {
		const unknown = { ...NOON, gender: 1, city: "New York" } as const;
		for (const useTrueSolarTime of [true, false]) {
			expect(() => getBaziChart({ ...unknown, useTrueSolarTime })).toThrow("not in built-in cache");
		}
	});

	test("an unknown city is fine once something else says which clock it runs on", () => {
		const unknown = {
			...JANUARY_NOON,
			gender: 1,
			city: "New York",
			useTrueSolarTime: false,
		} as const;
		const onNewYorkClock = getBaziChart({ ...unknown, city: "纽约" }).八字;
		expect(getBaziChart({ ...unknown, standardMeridian: -75 }).八字).toEqual(onNewYorkClock);
		expect(getBaziChart({ ...unknown, longitude: -74, latitude: 40.7 }).八字).toEqual(
			onNewYorkClock,
		);
	});
});

describe("across the date line", () => {
	/** Solar noon differs from clock noon by 4 minutes per degree, going the short way round. */
	const PLACES = [
		{ place: "Tonga", lat: -21.1, lon: -175.2, utcOffset: 13, minutes: -40.8 },
		{ place: "Samoa", lat: -13.8, lon: -171.8, utcOffset: 13, minutes: -27.2 },
		{ place: "Kiritimati", lat: 1.9, lon: -157.4, utcOffset: 14, minutes: -29.6 },
		{ place: "eastern Fiji", lat: -16.8, lon: -179.9, utcOffset: 12, minutes: 0.4 },
		{ place: "western Aleutians", lat: 52.9, lon: 173, utcOffset: -10, minutes: -148 },
	] as const;

	/** The equation of time in the middle of June. */
	const EQUATION_OF_TIME_TOLERANCE = 1;

	test("a birth keeps its own day when the clock and the longitude are on different sides", () => {
		for (const { place, lat, lon, utcOffset, minutes } of PLACES) {
			const chart = getBaziChart({
				...NOON,
				gender: 1,
				latitude: lat,
				longitude: lon,
				standardMeridian: utcOffset * DEGREES_PER_HOUR,
			});
			const error = Math.abs((chart.真太阳时?.修正分钟 ?? Number.NaN) - minutes);
			expect([place, error < EQUATION_OF_TIME_TOLERANCE]).toEqual([place, true]);
			expect([place, chart.八字.柱位详细.日柱.干支]).toEqual([place, "丁丑"]);
		}
	});
});
