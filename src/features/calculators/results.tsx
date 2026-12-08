"use client";

import { useState, type ComponentType } from "react";
import type { SimulationResult } from "../../core/energy";
import type { CalculatorReport, ReportMember } from "./orchestration";
import {
  clockTime,
  energy,
  quantity,
  recommendations,
  reportAssumptions,
  resultsMetrics,
  warningText,
} from "./report-content";

function IntervalDetails({ result }: { result: SimulationResult }) {
  const [show, setShow] = useState(false);
  const [intervalPage, setIntervalPage] = useState(0);
  const pageSize = 24;
  const start = intervalPage * pageSize;
  const end = Math.min(result.intervals.length, start + pageSize);
  const [chart, setChart] = useState<ComponentType<{ result: SimulationResult }> | null>(null);
  const [status, setStatus] = useState("");
  return (
    <>
      <div className="action-row">
        {!chart ? (
          <button
            className="button"
            type="button"
            disabled={status === "Loading charts…"}
            onClick={async () => {
              setStatus("Loading charts…");
              try {
                const chartModule = await import("./simulation-chart");
                setChart(() => chartModule.SimulationChart);
                setStatus("");
              } catch {
                setStatus("Charts are unavailable. Try again online or open the data table.");
              }
            }}
          >
            Show 24-hour charts
          </button>
        ) : null}
        <span className="help" role="status">
          {status}
        </span>
      </div>
      {chart ? <Chart component={chart} result={result} /> : null}
      <details
        className="result-disclosure"
        onToggle={(event) => setShow(event.currentTarget.open)}
      >
        <summary>Read interval data</summary>
        {show ? (
          <>
            <div
              className="table-scroll"
              tabIndex={0}
              role="region"
              aria-label="Scrollable simulation interval table"
            >
              <table className="data-table">
                <caption>Five-minute steps from {clockTime(result.startMinute)}</caption>
                <thead>
                  <tr>
                    <th scope="col">Local time</th>
                    <th scope="col">Battery at end</th>
                    <th scope="col">Solar</th>
                    <th scope="col">Bus demand</th>
                    <th scope="col">Stored</th>
                    <th scope="col">Discharged</th>
                    <th scope="col">Unmet</th>
                  </tr>
                </thead>
                <tbody>
                  {result.intervals.slice(start, end).map((step) => (
                    <tr key={step.elapsedStartMinute}>
                      <th scope="row">{clockTime(step.clockStartMinute)}</th>
                      <td>
                        {quantity(
                          (step.endStoredWh / result.battery.effectiveCapacityWh) * 100,
                          "%",
                        )}
                      </td>
                      <td>{energy(step.energy.solarBusWh)}</td>
                      <td>{energy(step.energy.requestedLoadBusWh)}</td>
                      <td>{energy(step.energy.storedChargeWh)}</td>
                      <td>{energy(step.energy.dischargedWh)}</td>
                      <td>{energy(step.energy.unmetApplianceWh)}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <nav className="action-row interval-pages" aria-label="Simulation intervals">
              <button
                className="button"
                type="button"
                disabled={start === 0}
                onClick={() => setIntervalPage(intervalPage - 1)}
              >
                Previous intervals
              </button>
              <p className="help" role="status">
                {start + 1}–{end} of {result.intervals.length}
              </p>
              <button
                className="button"
                type="button"
                disabled={end === result.intervals.length}
                onClick={() => setIntervalPage(intervalPage + 1)}
              >
                Next intervals
              </button>
            </nav>
          </>
        ) : null}
      </details>
    </>
  );
}

function Chart({
  component: LoadedChart,
  result,
}: {
  component: ComponentType<{ result: SimulationResult }>;
  result: SimulationResult;
}) {
  return <LoadedChart result={result} />;
}

function MemberDetails({ member, comparison }: { member: ReportMember; comparison: boolean }) {
  const warnings = member.calculation.warnings;
  const notes = recommendations(member);
  const modeled = member.calculation.mode === "simulation" ? member.calculation.result : null;
  return (
    <div className="result-details">
      {comparison ? <h3>{member.label}</h3> : null}
      {notes.length ? (
        <section className="result-notes">
          {comparison ? <h4>What to check</h4> : <h3>What to check</h3>}
          <ul>
            {notes.map((note) => (
              <li key={note}>{note}</li>
            ))}
          </ul>
        </section>
      ) : null}
      {warnings.length ? (
        <details className="result-disclosure">
          <summary>Warnings ({warnings.length})</summary>
          <ul>
            {warnings.map((warning) => (
              <li key={warning}>{warningText[warning]}</li>
            ))}
          </ul>
        </details>
      ) : null}
      <details className="result-disclosure">
        <summary>Calculation assumptions</summary>
        <dl className="metric-list">
          {reportAssumptions(member).map(([label, value]) => (
            <div key={label}>
              <dt>{label}</dt>
              <dd>{value}</dd>
            </div>
          ))}
        </dl>
      </details>
      {modeled ? <IntervalDetails result={modeled} /> : null}
    </div>
  );
}

export function Results({ report }: { report: CalculatorReport }) {
  const multiple = report.members.length > 1;
  const metrics = report.members.map(resultsMetrics);
  const first = metrics[0];
  return (
    <>
      {multiple ? (
        <>
          <p className="help">
            Both systems use the same appliances, schedule, starting charge, inverter settings and
            solar assumptions. Battery and rated solar capacity can differ.
          </p>
          <div
            className="table-scroll"
            tabIndex={0}
            role="region"
            aria-label="Scrollable system comparison"
          >
            <table className="data-table comparison-table">
              <caption className="sr-only">System A and System B comparison</caption>
              <thead>
                <tr>
                  <th scope="col">Metric</th>
                  {report.members.map((m) => (
                    <th key={m.label} scope="col">
                      {m.label}
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody>
                {first.map(([label], index) => (
                  <tr key={label}>
                    <th scope="row">{label}</th>
                    {metrics.map((values, member) => (
                      <td key={member}>{values[index]?.[1] ?? "Unavailable"}</td>
                    ))}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      ) : (
        <>
          <div className="primary-result">
            <p>{first[0][0]}</p>
            <strong>{first[0][1]}</strong>
          </div>
          <dl className="metric-list">
            {first.slice(1).map(([label, value]) => (
              <div key={label}>
                <dt>{label}</dt>
                <dd>{value}</dd>
              </div>
            ))}
          </dl>
        </>
      )}
      {report.scenarios.length ? (
        <details className="result-disclosure">
          <summary>Conservative, expected and optimistic scenarios</summary>
          <p className="help">
            Each scenario uses the displayed AC efficiency with the same loads and battery. Edit the
            efficiencies in Advanced mode.
          </p>
          <dl className="metric-list">
            {report.scenarios.map(({ label, hours }) => (
              <div key={label}>
                <dt>{label}</dt>
                <dd>{quantity(hours, "h")}</dd>
              </div>
            ))}
          </dl>
        </details>
      ) : null}
      {report.members.map((member) => (
        <MemberDetails key={member.label} member={member} comparison={multiple} />
      ))}
      <p className="help">
        Planning estimate. Verify equipment specifications and installation requirements before
        purchase or installation.
      </p>
    </>
  );
}
