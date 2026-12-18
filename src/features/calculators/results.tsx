"use client";

import { useState, type ComponentType } from "react";
import type { SimulationResult } from "../../core/energy";
import type { CalculatorReport, ReportMember } from "./orchestration";
import {
  clockTime,
  energy,
  metricNotes,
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

function EnergyBreakdown({ member }: { member: ReportMember }) {
  const calculation = member.calculation;
  if (calculation.mode !== "runtime" && calculation.mode !== "simulation") return null;
  const battery = calculation.result.battery;
  const runtime = calculation.mode === "runtime" ? calculation.result.energy : null;
  const delivered = runtime?.deliveredWh ?? null;
  const capacityLabel = battery.basis === "nominal" ? "rated capacity" : "declared usable capacity";
  return (
    <details className="result-disclosure">
      <summary>Where does the remaining energy go?</summary>
      <dl className="metric-list">
        <div>
          <dt>
            {battery.basis === "nominal" ? "Rated battery capacity" : "Declared usable capacity"}
          </dt>
          <dd>{energy(battery.declaredCapacityWh)}</dd>
        </div>
        <div>
          <dt>
            Starting stored energy{" "}
            <small className="metric-help">
              Declared capacity × capacity factor × starting charge. For Ah ratings, volts × Ah
              gives Wh.
            </small>
          </dt>
          <dd>{energy(battery.initialStoredWh)}</dd>
        </div>
        <div>
          <dt>Available battery energy</dt>
          <dd>{energy(battery.availableDischargeWh)}</dd>
        </div>
        <div>
          <dt>
            Reserve threshold{" "}
            <small className="metric-help">
              Effective capacity × {quantity(battery.effectiveReserveFraction * 100, "%")} reserve
              used by the model.
            </small>
          </dt>
          <dd>{energy(battery.reserveWh)}</dd>
        </div>
        {runtime ? (
          <>
            {delivered !== null ? (
              <div>
                <dt>Estimated energy delivered to appliances</dt>
                <dd>{energy(delivered)}</dd>
              </div>
            ) : null}
            <div>
              <dt>
                Retained battery energy{" "}
                <small className="metric-help">
                  Energy left at the discharge cutoff, capped at the energy present at the start.
                </small>
              </dt>
              <dd>{energy(runtime.retainedWh)}</dd>
            </div>
            <div>
              <dt>
                AC conversion losses{" "}
                <small className="metric-help">AC conversion loss in watts × runtime.</small>
              </dt>
              <dd>{energy(runtime.acLossWh)}</dd>
            </div>
            <div>
              <dt>
                DC conversion losses{" "}
                <small className="metric-help">DC conversion loss in watts × runtime.</small>
              </dt>
              <dd>{energy(runtime.dcLossWh)}</dd>
            </div>
            <div>
              <dt>
                Inverter idle consumption{" "}
                <small className="metric-help">
                  Separate inverter overhead in watts × runtime.
                </small>
              </dt>
              <dd>{energy(runtime.inverterIdleWh)}</dd>
            </div>
            <div>
              <dt>
                DC overhead <small className="metric-help">DC overhead in watts × runtime.</small>
              </dt>
              <dd>{energy(runtime.dcIdleWh)}</dd>
            </div>
          </>
        ) : null}
      </dl>
      {delivered !== null && runtime?.utilization != null ? (
        <>
          <meter
            className="energy-meter"
            min={0}
            max={battery.declaredCapacityWh}
            value={delivered}
            aria-label={"Estimated appliance energy as a share of " + capacityLabel}
          />
          <p>
            An estimated {quantity(runtime.utilization * 100, "%")} of {capacityLabel} reaches your
            appliances under these conditions.
          </p>
        </>
      ) : null}
      <p className="help">
        {runtime
          ? "Reserve stays in the battery. Conversion and idle overhead consume energy. Battery condition and starting charge can also reduce the available energy."
          : "Solar and battery flows are tracked separately in the daily ledger. Final stored energy and unmet demand describe different parts of the simulation."}
      </p>
    </details>
  );
}

function MemberDetails({ member, comparison }: { member: ReportMember; comparison: boolean }) {
  const warnings = member.calculation.warnings;
  const notes = recommendations(member);
  const modeled = member.calculation.mode === "simulation" ? member.calculation.result : null;
  return (
    <div className="result-details">
      {comparison ? <h3>{member.label}</h3> : null}
      <EnergyBreakdown member={member} />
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
  const notes = metricNotes(report.members[0]);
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
                    <th scope="row">
                      {label}
                      {notes[label] && <small className="metric-help">{notes[label]}</small>}
                    </th>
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
            {notes[first[0][0]] && <small className="metric-help">{notes[first[0][0]]}</small>}
          </div>
          <dl className="metric-list">
            {first.slice(1).map(([label, value]) => (
              <div key={label}>
                <dt>
                  {label}
                  {notes[label] && <small className="metric-help">{notes[label]}</small>}
                </dt>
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
            Each estimate uses an assumed AC efficiency with the same loads and battery. Actual
            runtime can fall outside these estimates. Edit the efficiencies in Advanced mode.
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
