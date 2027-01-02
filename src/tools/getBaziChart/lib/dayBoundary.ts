import type { Sect } from "@bazi-flex/core";

export const DAY_BOUNDARIES = ["23:00", "00:00"] as const;

export type DayBoundary = (typeof DAY_BOUNDARIES)[number];

const SECT_BY_BOUNDARY: Record<DayBoundary, Sect> = { "23:00": 1, "00:00": 2 };

export function sectOf(boundary: DayBoundary | undefined): Sect | undefined {
	return boundary === undefined ? undefined : SECT_BY_BOUNDARY[boundary];
}
