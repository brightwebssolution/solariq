# SolarIQ energy calculation contract v1

## Requests, units and versioning

The public engine entry point is `calculateEnergy(input)` in `src/core/energy/index.ts`. `compareScenarios` runs the same entry point for two or three distinct named cases of the same mode. Each case supplies its own inputs and overrides. Conservative, expected and optimistic are descriptive labels for explicit assumption choices. They carry no statistical interpretation.

Valid results carry `engineVersion` and `assumptionsVersion`, both `1.0.0`, the calculation mode, validated request, resolved assumptions, result state and warning codes. Store the versioned request to replay or export the calculation. Unknown requested versions produce a structured failure. Validation errors use a code, field path and safe message. The supported input is JSON data. Serialize the result as-is and round only when rendering it.

Units are W, Wh, V, Ah, hours and local clock minutes. SOC, reserve, duty and efficiency use unitless fractions. An interface accepting percentages converts them once. Power from AC voltage × current is apparent power in VA unless power factor is known.

## Approved planning defaults

| Assumption | Default |
| --- | --- |
| Incremental AC and DC conversion efficiency | 0.90 AC and 0.95 DC |
| Inverter overhead while enabled | 10 W portable and 25 W standalone |
| Separate DC overhead | 0 W |
| Rated solar factor and peak sun hours | 0.75 and 4.5 h |
| Charger efficiency from DC bus to stored energy | 0.95 |
| Initial SOC and battery capacity factor | 1 and 1 |
| Additional user reserve | 0 |
| Nominal chemistry usable discharge | LiFePO₄ 0.90, lithium-ion 0.85, lead-acid 0.50, AGM 0.50, portable 0.95, custom supplied by the caller |
| Simulation grid and illustrative daylight | 5 minutes and 06:00–18:00 local |
| Sizing headroom | Inverter 0.25, battery 0, solar 0 |
| Battery-served share for solar sizing when omitted | 1, reported as an assumption |

These are editable planning values. Supply applicable manufacturer limits or measured values at the documented boundary. The engine keeps versioned overrides and the selected model separate from the original defaults.

## Battery and reserve

Entered capacity is direct Wh or voltage in V × capacity in Ah. Effective capacity is entered Wh × capacity factor. For nominal capacity, the chemistry floor is 1 minus permitted discharge, using manufacturer data first, then the custom setting or versioned chemistry default. Effective reserve is the greater of the chemistry floor and the user reserve. Both are fractions of effective nominal capacity.

In declared-usable mode, SOC and any explicit user reserve are fractions of the effective usable window. The chemistry floor is skipped. Opening stored energy is effective capacity × SOC, reserve energy is effective capacity × effective reserve, and available discharge is the positive difference. At or below reserve the model supplies zero battery discharge. It preserves the actual opening energy below reserve so later charging starts from the correct state.

## Loads, schedule and runtime

A rated appliance contributes rated W × quantity × duty. An average input contributes entered average W × quantity. Daily appliance energy is its average W × scheduled hours. A missing schedule is all-day and an empty schedule is off. Windows include the opening minute and exclude the closing minute. Windows ending before their start cross midnight. Equal endpoints and overlaps are rejected, and adjacent windows are valid. Use 0–1440 for all day.

Rated running W, a provided maximum running W, and startup surge are tracked separately from averaged consumption. Within a scheduled window the duty model uses constant mean power, so it cannot predict individual compressor or motor start times. Average-only loads without maximum running W supply a lower bound. The known surge envelope assumes coincident starts within the active schedule and flags missing startup data. Surge is excluded from continuous energy demand.

Shared DC-bus demand is AC appliance W ÷ AC efficiency plus DC appliance W ÷ DC efficiency plus applicable overhead. The inverter overhead uses the standalone default unless the input selects portable equipment or supplies its own idle W. Auto enables the inverter during positive AC demand. On keeps it enabled. Off disconnects AC and the engine reports that demand as unmet in simulation. In the incremental efficiency model, enabled inverter idle is added once. The overall efficiency model bundles active overhead into the AC loss figure when supplying AC. An enabled, unloaded inverter instead uses its explicit or default idle rating. Optional DC overhead applies when DC loads are active.

Battery-only runtime is available discharge Wh ÷ constant bus demand W. The caller can select a clock minute for active loads, or omit it to evaluate the mean power of all enabled loads as simultaneous. With zero demand the model returns `no_discharge` and a null duration. With positive demand and no available energy it returns zero. Disconnected required AC yields `unsupported` and a null duration. Inverter and discharge ratings produce separate compatibility warnings and do not change the theoretical quotient.

## Solar boundaries

| Input | Interpretation |
| --- | --- |
| Rated array | Daily modeled potential at the bus is rated W × peak sun hours × solar factor. The factor covers modeled panel, environmental and upstream conversion losses to the bus. Potential is labeled separately from profiled delivery. |
| DC-bus measurement | The DC-bus sample or total already includes upstream behavior. The engine preserves it without applying panel derate or a second controller cap. |
| Panel-side measurement | The original measurement is preserved. Using it on the bus requires an explicit panel-to-bus efficiency. A supplied controller output cap then applies to the modeled bus delivery. |
| Battery-side measurement | The stored-boundary reading is preserved. Shared-bus simulation requires a measurement or model of available bus supply, so a battery-side reading alone returns a structured insufficient-input issue. |
| Known daily energy | The declared energy boundary is preserved. A daily total gives no timing data. A simulation of positive daily energy requires caller-selected illustrative timing. |

A full-day measured profile contains mean W values over consecutive equal-duration intervals starting at local midnight. A single instantaneous sample has no daily profile. For modeled timing, the caller explicitly selects `uniform-daylight` with optional start/end overrides. Rated modeled potential is spread uniformly across the chosen daylight hours before clipping. The engine rejects peak sun hours that exceed the selected daylight duration for a positive rated array. Peak sun hours are equivalent full-sun energy, while daylight describes a clock window. All solar profiles are for a date-free illustrative day.

## 24-hour shared-bus simulation

The engine evaluates exactly one local civil day from the selected start minute. It splits the display grid at schedule changes, daylight transitions and measurement boundaries, then integrates constant power over each subinterval. It uses source energy first for active bus demand. With remaining surplus, charger input Wh is the minimum of surplus Wh, charger input cap × hours, the optional stored-side charge cap × hours divided by charging efficiency, and remaining storage room Wh divided by charging efficiency. Stored charge is input × charging efficiency. The difference is charging loss, and unused surplus is bus curtailment. Modeled upstream clipping is tracked separately.

For a deficit, discharged Wh is the minimum of deficit Wh, discharge cap × hours, and stored Wh above reserve. Remaining deficit is unmet bus energy. The model accounts for energy delivered and losses proportionally when there is only partial bus service. This is an aggregate energy allocation convention. Device-specific priority, restart and brownout behavior require equipment data. Disconnected AC is reported separately through unmet appliance Wh. Unknown equipment caps are flagged and the model evaluates the supplied energy inputs without that cap.

Battery reserve and full-charge event times use remaining Wh divided by the applicable flow rate within the subinterval. The engine distinguishes `at_start`, `reached` and `not_reached` and reports first unmet demand independently. It keeps storage in its physical range, and it can report served load again after solar returns.

At each output interval and across the day:

- Requested bus Wh = served appliance Wh + AC/DC losses Wh + AC/DC idle Wh + unmet bus Wh.
- Bus solar Wh + discharged Wh = served appliance Wh + AC/DC losses Wh + AC/DC idle Wh + stored charge Wh + charging loss Wh + curtailed bus Wh.
- Closing stored Wh = opening stored Wh + stored charge Wh − discharged Wh.
- Requested appliance Wh = served appliance Wh + unmet appliance Wh.

Battery discharge is on the modeled shared bus, with conversion/overhead downstream. The model covers solar and storage in one day. It omits grid charging, temperature and high-rate battery effects, individual inverter trips, battery charge taper, self-discharge and repeated-day guarantees.

## Sizing

For the desired battery-only backup duration, the required discharge energy is backup hours × selected constant bus demand × (1 + battery headroom). Nominal required Wh divides this by capacity factor × usable nominal fraction. Declared-usable required Wh divides by capacity factor × (1 − user reserve) and skips the chemistry floor. A zero usable fraction makes the applicable sizing estimate unavailable. Backup sizing assumes full opening charge with no solar contribution.

Daily energy is integrated over the actual appliance schedules. For battery-served share `f` of daily bus energy, required solar W is daily bus Wh × [(1 − f) + f ÷ charger efficiency] × (1 + solar headroom) ÷ (peak sun hours × solar factor). Zero solar yield produces an unavailable sizing result. Disconnected AC makes affected demand estimates unavailable. Continuous inverter requirement is the concurrent scheduled AC running envelope with inverter headroom. The independent coincident-start estimate is a surge envelope, with unknown data flagged. Installation decisions also require equipment compatibility and electrical design review.

## Numeric domain and conservation tolerance

| Field | Supported domain |
| --- | --- |
| Appliances and schedules | Up to 100 items, 1–1,000 devices per item, and up to 12 windows per item |
| Input power | 0 to 1,000,000 W per supplied rating, sample, overhead or limit |
| Capacity | 1e-9 to 100,000,000 Wh after conversion, with voltage capped at 1,500 V and capacity at 1,000,000 Ah per entered battery |
| Daily energy and backup duration | Up to 24,000,000 Wh and 8,760 h respectively |
| Ratios | Efficiencies and battery capacity factors from 1e-6 to 1, other positive inputs from 1e-9 where relevant. Zero is allowed for SOC, reserve, duty, solar factor and applicable power limits. |
| Simulation resolution | 1–60 whole minutes dividing 1,440; at most 1,440 profile samples and 1,440 output intervals per scenario |
| Sizing headroom | 0–4 as a fraction |
| Request traversal | At most 16,000 nodes, depth 10, 32 fields per object, and 80 characters per string or key |

The caps constrain untrusted calculation cost and serialized record count. They describe the supported software domain. Use full binary64 precision. Conservation checks use `abs(lhs − rhs) ≤ 1e-8 Wh + 1e-12 × max(abs(lhs), abs(rhs))`. The absolute term covers cancellation near zero and the relative term covers summing a day of values across a large supported input scale. Both are exercised across deterministic generated scenarios and a high-power boundary case. Serialized defined states use finite numbers or explicit nulls.

## Worked verification fixtures

| Case | Result |
| --- | --- |
| 960 Wh full, manufacturer usable fraction 1, 100 W AC, 0.90 incremental conversion and 10 W idle | 7.9266055 h |
| Same with 5% effective reserve | 7.5302752 h |
| 12 V × 200 Ah with 50% reserve | 2,400 Wh nominal and 1,200 Wh available |
| 960 usable Wh at 50% charge | 480 Wh before a user margin or aging adjustment |
| 400 W × 4.5 h × 0.75 | 1,350 Wh modeled bus potential |
| 150 W fridge × 0.30 duty | 45 W average |
| 90 W AC + 95 W DC with the default conversions and 10 W idle | 210 W bus demand |
| One hour, 300 W bus solar, 100 W bus demand, 150 W charger cap and 0.95 efficiency | 142.5 Wh stored, 50 Wh curtailed, 7.5 Wh charging loss |
| One hour, no solar, 100 W demand and 40 Wh available | 40 Wh discharged, 60 Wh unmet, reserve and first unmet at minute 24 |
| Five minutes, 200 W solar surplus, 5 Wh storage room and 0.95 efficiency | 5 Wh stored, 0.263158 Wh charging loss, 11.403509 Wh curtailed, full after about 1.579 minutes |
| Five minutes, 5 Wh above reserve with 100 W deficit | Reserve at minute 3 and 3.333333 Wh unmet |
| 1,350 Wh daily bus demand, 4.5 PSH, 0.75 derate, 0.95 charge efficiency | 410.526316 W solar for a 50% battery-served share and 421.052632 W for a 100% share |

See [TESTING-STRATEGY.md](TESTING-STRATEGY.md) and [PROGRESS.md](PROGRESS.md) for executable coverage and measured verification.
# Phase 4.1 energy ledger extension

Runtime returns an additive energy ledger using the same battery-side loads and runtime, without changing the version 1.0.0 request or assumptions. Each demand component in watts is multiplied by elapsed hours for the corresponding watt-hours. The ledger distinguishes appliance energy, AC/DC conversion, active idle draw and retained energy. Retained energy is the lesser of starting stored energy and the reserve threshold when a result is estimable. A null ledger is used for undefined runtime or a known hardware overload. Utilization uses declared nominal capacity as its denominator and is omitted for declared usable capacity and solar-assisted results. The solar simulation keeps its existing storage and solar ledger.

Illustrative AC scenarios are 95%, 90% and 85%. DC assumptions retain their prior values. The 1,000 Wh golden case with 50 Wh reserve, 100 W AC, 90% incremental efficiency and 10 W idle yields 7.844 h, 784.4 Wh delivered, 87.2 Wh conversion loss and 78.4 Wh idle loss.
