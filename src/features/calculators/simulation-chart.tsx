import type { SimulationResult } from "../../core/energy";

const left = 66;
const right = 638;
const top = 14;
const bottom = 153;
const axis = new Intl.NumberFormat("en", { notation: "compact", maximumFractionDigits: 1 });
const x = (index: number, count: number) =>
  left + ((right - left) * index) / Math.max(1, count - 1);
const y = (value: number, cap: number) => bottom - ((bottom - top) * value) / cap;
function points(values: number[], cap: number) {
  return values
    .map((value, index) => x(index, values.length).toFixed(2) + "," + y(value, cap).toFixed(2))
    .join(" ");
}

function Axes({ maximum }: { maximum: number }) {
  return (
    <g className="chart-axes" fontSize="13">
      {[0, 0.5, 1].map((fraction) => (
        <g key={fraction}>
          <line x1={left} x2={right} y1={y(fraction, 1)} y2={y(fraction, 1)} />
          <text x={left - 6} y={y(fraction, 1) + 4} textAnchor="end">
            {axis.format(fraction * maximum)}
          </text>
        </g>
      ))}
      {[0, 6, 12, 18, 24].map((hour) => (
        <text key={hour} x={left + ((right - left) * hour) / 24} y={176} textAnchor="middle">
          {hour} h
        </text>
      ))}
    </g>
  );
}

export function SimulationChart({ result }: { result: SimulationResult }) {
  const steps = result.intervals;
  const batteryCapacity = result.battery.effectiveCapacityWh;
  const charge = [
    result.battery.initialSoc,
    ...steps.map((step) => step.endStoredWh / batteryCapacity),
  ];
  const lines = [
    { name: "Solar at bus", key: "solarBusWh", color: "var(--chart-solar)", dash: undefined },
    { name: "Bus demand", key: "requestedLoadBusWh", color: "var(--chart-demand)", dash: "7 4" },
    { name: "Stored charge", key: "storedChargeWh", color: "var(--chart-charge)", dash: "2 4" },
    { name: "Discharge", key: "dischargedWh", color: "var(--chart-discharge)", dash: "11 4 2 4" },
  ] as const;
  const max = Math.max(1, ...steps.flatMap((step) => lines.map((line) => step.energy[line.key])));
  const markers = [result.firstReserve, result.firstFull, result.firstUnmet].filter(
    (event) => event.state === "reached",
  );
  return (
    <div className="simulation-charts">
      <figure>
        <figcaption>Battery state of charge (%)</figcaption>
        <svg
          viewBox="0 0 680 187"
          role="img"
          aria-label="Battery state of charge over 24 hours with a reserve line and marked events. Exact values are available in the interval table."
        >
          <Axes maximum={100} />
          <polyline
            points={points(charge, 1)}
            fill="none"
            stroke="var(--chart-solar)"
            strokeWidth={3}
          />
          <line
            x1={left}
            x2={right}
            y1={y(result.battery.effectiveReserveFraction, 1)}
            y2={y(result.battery.effectiveReserveFraction, 1)}
            stroke="var(--chart-demand)"
            strokeDasharray="6 4"
            strokeWidth={2}
          />
          {markers.map((event, index) => {
            const position =
              left + ((right - left) * event.elapsedMinutes) / result.durationMinutes;
            return (
              <line
                key={index}
                x1={position}
                x2={position}
                y1={top}
                y2={bottom}
                stroke="var(--chart-discharge)"
                strokeDasharray="2 4"
                strokeWidth={2}
              />
            );
          })}
        </svg>
        <ul className="chart-legend">
          <li>Solid · Charge</li>
          <li>Dashed · Reserve floor</li>
          <li>Dotted vertical · Events</li>
        </ul>
      </figure>
      <figure>
        <figcaption>Solar, demand and battery flows (Wh per interval)</figcaption>
        <svg
          viewBox="0 0 680 187"
          role="img"
          aria-label="Solar generation, requested bus demand, charging and discharge for each interval. Exact values are available in the interval table."
        >
          <Axes maximum={max} />
          {lines.map((line) => (
            <polyline
              key={line.key}
              points={points(
                steps.map((step) => step.energy[line.key]),
                max,
              )}
              fill="none"
              stroke={line.color}
              strokeWidth={2.5}
              strokeDasharray={line.dash}
            />
          ))}
        </svg>
        <ul className="chart-legend">
          {lines.map((line) => (
            <li key={line.name}>
              <span style={{ color: line.color }}>●</span> {line.name}
            </li>
          ))}
        </ul>
      </figure>
    </div>
  );
}
