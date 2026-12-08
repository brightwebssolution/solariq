export const DAY_MINUTES = 24 * 60;
export const MINUTES_PER_HOUR = 60;

export type Window = { startMinute: number; endMinute: number };
export type Span = readonly [start: number, end: number];

export function ampHoursToWattHours(voltageV: number, capacityAh: number): number {
  return voltageV * capacityAh;
}

export function wattsToWattHours(powerW: number, durationHours: number): number {
  return powerW * durationHours;
}

export function percentToFraction(percent: number): number {
  return percent / 100;
}

export function minutesToHours(minutes: number): number {
  return minutes / MINUTES_PER_HOUR;
}

export function clockMinute(minute: number): number {
  return minute % DAY_MINUTES;
}

export function daySpans(windows: readonly Window[] | undefined): Span[] {
  if (!windows) return [[0, DAY_MINUTES]];

  const spans: Span[] = [];
  for (const { startMinute, endMinute } of windows) {
    if (startMinute < endMinute) {
      spans.push([startMinute, endMinute]);
    } else if (startMinute > endMinute) {
      if (endMinute > 0) spans.push([0, endMinute]);
      spans.push([startMinute, DAY_MINUTES]);
    }
  }
  return spans.sort((a, b) => a[0] - b[0]);
}
