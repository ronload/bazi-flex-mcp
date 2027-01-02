import { todayIsoDate } from "../../time/iso.js";
import { sexagenaryYearOfDate } from "../../time/sexagenaryYear.js";

const DEFAULT_LIUNIAN_RADIUS = 3;
export const MAX_LIUNIAN_YEARS = 120;

export interface ResolvedChartRequest {
	referenceDate: string;
	/** Gregorian year. Drives 大运 `当前`. */
	referenceYear: number;
	/** 立春-bounded 干支年. Drives 流年 `当前`, and differs from `referenceYear` between Jan 1 and 立春. */
	currentSexagenaryYear: number;
	liunianRange: { start: number; end: number };
}

export interface ChartRequestParams {
	referenceDate?: string | undefined;
	liunianStart?: number | undefined;
	liunianEnd?: number | undefined;
}

function assertLiunianRangeWithinLimit({ start, end }: { start: number; end: number }): void {
	const years = end - start + 1;
	if (years <= MAX_LIUNIAN_YEARS) return;
	throw new Error(
		`The 流年 range ${start} to ${end} covers ${years} years, and one call returns at most ${MAX_LIUNIAN_YEARS}. Pass both liunianStart and liunianEnd to narrow it.`,
	);
}

/** Single read point for the clock, so tests and the oracle harness can inject it. */
export function resolveChartRequest(
	params: ChartRequestParams,
	now: () => string = todayIsoDate,
): ResolvedChartRequest {
	const referenceDate = params.referenceDate ?? now();
	const currentSexagenaryYear = sexagenaryYearOfDate(referenceDate);
	const liunianRange = {
		start: params.liunianStart ?? currentSexagenaryYear - DEFAULT_LIUNIAN_RADIUS,
		end: params.liunianEnd ?? currentSexagenaryYear + DEFAULT_LIUNIAN_RADIUS,
	};
	assertLiunianRangeWithinLimit(liunianRange);
	return {
		referenceDate,
		referenceYear: Number(referenceDate.slice(0, 4)),
		currentSexagenaryYear,
		liunianRange,
	};
}
