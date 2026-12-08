import { DAY_MINUTES, daySpans, minutesToHours, type Span } from "./units";
import type { LoadInput } from "./validation";

export function prepareLoads(inputs: readonly LoadInput[]) {
  return inputs.map((input) => {
    const quantity = input.quantity ?? 1;
    const dutyFraction = input.power.kind === "rated" ? (input.power.dutyFraction ?? 1) : null;
    const averageW =
      quantity *
      (input.power.kind === "rated"
        ? input.power.ratedW * (dutyFraction ?? 1)
        : input.power.averageW);
    const runningW =
      input.maximumRunningW ?? (input.power.kind === "rated" ? input.power.ratedW : null);
    const minimumRunningW = runningW === null ? averageW : runningW * quantity;
    const surgeW = input.startupSurgeW === undefined ? null : input.startupSurgeW * quantity;
    const spans = daySpans(input.schedule);
    const scheduledHours = minutesToHours(
      spans.reduce((sum, [start, end]) => sum + end - start, 0),
    );

    return {
      output: input.output,
      averageW,
      minimumRunningW,
      runningKnown: runningW !== null,
      surgeW,
      dutyAveraged: dutyFraction !== null && dutyFraction > 0 && dutyFraction < 1,
      spans,
      scheduledHours,
      dailyWh: averageW * scheduledHours,
    };
  });
}

export type PreparedLoad = ReturnType<typeof prepareLoads>[number];

export function activeAt(spans: readonly Span[], minute: number | undefined): boolean {
  if (minute === undefined) return spans.length > 0;
  return spans.some(([start, end]) => minute >= start && minute < end);
}

export function loadAt(loads: readonly PreparedLoad[], minute?: number) {
  const demand = {
    acW: 0,
    dcW: 0,
    acRunningLowerBoundW: 0,
    dcRunningLowerBoundW: 0,
    acSurgeLowerBoundW: 0,
    dcSurgeLowerBoundW: 0,
    acRunningKnown: true,
    dcRunningKnown: true,
    acSurgeKnown: true,
    dcSurgeKnown: true,
    dutyAveraged: false,
  };
  for (const load of loads) {
    if (load.averageW === 0 || !activeAt(load.spans, minute)) continue;
    demand.dutyAveraged ||= load.dutyAveraged;
    if (load.output === "ac") {
      demand.acW += load.averageW;
      demand.acRunningLowerBoundW += load.minimumRunningW;
      demand.acSurgeLowerBoundW += load.surgeW ?? load.minimumRunningW;
      demand.acRunningKnown &&= load.runningKnown;
      demand.acSurgeKnown &&= load.surgeW !== null;
    } else {
      demand.dcW += load.averageW;
      demand.dcRunningLowerBoundW += load.minimumRunningW;
      demand.dcRunningKnown &&= load.runningKnown;
      demand.dcSurgeLowerBoundW += load.surgeW ?? load.minimumRunningW;
      demand.dcSurgeKnown &&= load.surgeW !== null;
    }
  }
  return demand;
}

export type ApplianceDemand = ReturnType<typeof loadAt>;

export function loadBoundaries(loads: readonly PreparedLoad[]): number[] {
  const boundaries = new Set([0, DAY_MINUTES]);
  for (const load of loads) {
    for (const [start, end] of load.spans) {
      boundaries.add(start);
      boundaries.add(end);
    }
  }
  return [...boundaries].sort((a, b) => a - b);
}
