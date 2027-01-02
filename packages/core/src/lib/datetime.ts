import type { ClockDateTime } from "./solarTime.js";

export function pad2(value: number): string {
	return value.toString().padStart(2, "0");
}

export function formatDate(year: number, month: number, day: number): string {
	return `${year}-${pad2(month)}-${pad2(day)}`;
}

export function secondsBefore(dt: ClockDateTime, seconds: number): ClockDateTime {
	if (seconds === 0) return dt;
	const shifted = new Date(0);
	shifted.setUTCFullYear(dt.year, dt.month - 1, dt.day);
	shifted.setUTCHours(dt.hour, dt.minute, (dt.second ?? 0) - seconds);
	return {
		year: shifted.getUTCFullYear(),
		month: shifted.getUTCMonth() + 1,
		day: shifted.getUTCDate(),
		hour: shifted.getUTCHours(),
		minute: shifted.getUTCMinutes(),
		second: shifted.getUTCSeconds(),
	};
}

export function formatMinutePrecision(dt: ClockDateTime): string {
	return `${formatDate(dt.year, dt.month, dt.day)} ${pad2(dt.hour)}:${pad2(dt.minute)}`;
}
