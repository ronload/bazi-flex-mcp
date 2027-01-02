# @bazi-flex/core

Bazi calculation owned by this repository, so the MCP layer stops depending on
a package whose exports map closes off the internals it needs.

## Layout

`src/lib/` is vendored upstream code and is exempt from this repository's
Biome config, so it can stay diffable against its origin. Everything else is
written here: `src/calendar/` replaces upstream `lib/bazi.ts`, which was only a
carrier for `tyme4ts` calls, and `src/getBaziChart.ts` replaces the upstream
entry point minus its 黄历 half, and `src/birthClock.ts` with `src/timeZone.ts`
works out which clock a birth time was read from.

## Provenance

`src/lib/` is vendored from
[shunshi-ai/bazi-reader-mcp](https://github.com/shunshi-ai/bazi-reader-mcp),
`packages/bazi-core`, tag `v0.2.0`, commit
`53e64721eb341d7360d10e5873a2c8b4a3912e16`. Copyright (c) 2026 Shunshi.AI,
MIT licensed. `LICENSE` in this directory is that project's license file,
carried over unmodified.

The copies started byte-identical to upstream. Their git blob SHAs at the
vendoring commit were:

| file                   | blob SHA                                   |
| ---------------------- | ------------------------------------------ |
| `src/lib/cityCache.ts` | `ada10a488edc5b3c655cd0dfc7a6995f303e52db` |
| `src/lib/relations.ts` | `d69213fcedef766d2d5d74fb73322ba3fa3c60f8` |
| `src/lib/shensha.ts`   | `c618e3473a191c22005c35e04e0855eb045c5e37` |
| `src/lib/solarTime.ts` | `53c695fad7299695d14a1e22afdb378ff8afef9f` |

The same MIT text ships in the published npm tarball, and its blob SHA there
matches the one in the upstream repository, at both the repository root and
this package's directory. That is what makes vendoring the TypeScript sources
rather than the compiled `dist` legitimate.

## Parity

Parity with the published upstream package was established by a sweep harness
before the dependency was dropped, and the oracle baseline in `test/oracle` was
first captured while the package was still installed. The in-repo calculation
therefore agrees with upstream everywhere except the deliberate divergences
below.

## Deliberate divergences from upstream

- **Birth clocks.** Upstream derived a city's clock from its longitude, which is
  wrong for 18 cities in the table (western China, 鸡西, Singapore, Malaysia,
  Yangon), and knew nothing of daylight saving or offsets that have since
  changed. Every city now carries its IANA time zone, and `src/birthClock.ts`
  looks up the offset in force at the birth. Naming a city keeps its clock even
  when coordinates are passed too, where upstream ignored it.
  `test/standardMeridian.test.ts` checks the zone of every city and
  `test/birthClock.test.ts` the history.
- **Daylight saving.** It comes off 日柱 and 时柱 even when no true solar time is
  applied. `Intl` does not say whether an offset is daylight saving, so it is
  inferred from the clock moving ahead and back within a year. That misses the
  war years some countries spent on it without a break, which only matters for a
  birth given with a time zone but no location.
- **The date line.** Upstream subtracted the meridian from the longitude as is,
  so a place whose clock belongs to the other side of the date line (Tonga,
  Samoa, Kiribati) came out a whole day off. The difference is now taken the
  short way round. `test/standardMeridian.test.ts` covers both directions.
- **Solar terms as instants.** Upstream compared true solar time at the
  birthplace with solar terms stated on the UTC+8 clock. 年柱, 月柱 and 起运 now
  come from the birth instant converted to that clock, while 日柱 and 时柱 stay
  on true solar time. Births with neither a location nor a meridian are
  unaffected. `test/birthInstant.test.ts` checks that one instant gives one
  answer in every city.
- **Impossible dates.** Upstream rolled 2000-02-30 over to March 1 when a city
  was given and threw otherwise. Both now throw.
- **Unknown cities.** Upstream ignored the city when true solar time was off. It
  now decides which clock the birth was read from, so a city missing from the
  table throws there too, unless coordinates or a meridian are given.

## Entry points

`getBaziChart` needs a birth hour. `getThreePillarChart` does not, and it is a
native three-pillar calculation rather than a full chart with the hour pillar
stripped off afterwards.

Without an hour, 年柱 and 月柱 have to pick a convention, because a 節 splits its
own day. This package attributes the whole calendar day to the 節 that starts on
it, and reports the other candidate in `节气歧义` rather than hiding it. The day
is the birthplace's own when `timeZone` or `standardMeridian` is given, and
UTC+8's otherwise. 日柱 has the same problem on every date, because it moves on at
23:00, or at midnight by a clock on daylight saving. The chart
takes the pillar before that, and `日柱歧义` gives the one after.
`test/threePillars.test.ts` pins both halves: on days with no 節 the native chart
must still match the noon full chart field for field, down to 神煞 and 起运日期.

## 子时分日法

`tyme4ts` resolves the eight char through `LunarHour.provider`, a static field,
and `ChildLimit` re-derives its own eight char internally, so 起运 direction
follows that field too. A per-call provider argument therefore cannot express
`sect` on its own. `src/calendar/sect.ts` is the single place that assigns it,
unconditionally, so no call inherits the previous call's sect.
