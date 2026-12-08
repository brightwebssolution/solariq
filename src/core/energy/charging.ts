import { MINUTES_PER_HOUR, wattsToWattHours } from "./units";

type Transfer = {
  storedWh: number;
  solarBusW: number;
  demandBusW: number;
  hours: number;
  maxCapacityWh: number;
  reserveWh: number;
  chargeEfficiency: number;
  chargeLimitW?: number;
  storedChargeLimitW?: number;
  dischargeLimitW?: number;
};

export function transferEnergy(flow: Transfer) {
  const directW = Math.min(flow.solarBusW, flow.demandBusW);
  const surplusW = flow.solarBusW - directW;
  const deficitW = flow.demandBusW - directW;
  const batteryLimitAtBusW =
    flow.storedChargeLimitW === undefined
      ? surplusW
      : flow.storedChargeLimitW / flow.chargeEfficiency;
  const chargeInputW = Math.min(surplusW, flow.chargeLimitW ?? surplusW, batteryLimitAtBusW);
  const dischargeW = Math.min(deficitW, flow.dischargeLimitW ?? deficitW);
  const roomWh = Math.max(0, flow.maxCapacityWh - flow.storedWh);
  const availableWh = Math.max(0, flow.storedWh - flow.reserveWh);
  const potentialInputWh = wattsToWattHours(chargeInputW, flow.hours);
  const potentialStoredWh = potentialInputWh * flow.chargeEfficiency;
  const storedChargeWh = Math.min(roomWh, potentialStoredWh);
  const actualInputWh =
    storedChargeWh < potentialStoredWh ? roomWh / flow.chargeEfficiency : potentialInputWh;
  const potentialDischargeWh = wattsToWattHours(dischargeW, flow.hours);
  const dischargedWh = Math.min(availableWh, potentialDischargeWh);

  const fullAfterMinutes =
    roomWh > 0 && potentialStoredWh >= roomWh
      ? (roomWh / (chargeInputW * flow.chargeEfficiency)) * MINUTES_PER_HOUR
      : null;
  const reserveAfterMinutes =
    availableWh > 0 && potentialDischargeWh >= availableWh
      ? (availableWh / dischargeW) * MINUTES_PER_HOUR
      : null;
  let finalStoredWh = Math.min(
    flow.maxCapacityWh,
    Math.max(0, flow.storedWh + storedChargeWh - dischargedWh),
  );
  if (fullAfterMinutes !== null) finalStoredWh = flow.maxCapacityWh;
  if (reserveAfterMinutes !== null) finalStoredWh = flow.reserveWh;

  const directWh = wattsToWattHours(directW, flow.hours);
  const deficitWh = wattsToWattHours(deficitW, flow.hours);
  const unmetBusWh = Math.max(0, deficitWh - dischargedWh);
  const firstUnmetAfterMinutes =
    unmetBusWh === 0 ? null : dischargeW < deficitW || availableWh === 0 ? 0 : reserveAfterMinutes;

  return {
    finalStoredWh,
    directWh,
    storedChargeWh,
    chargingLossWh: Math.max(0, actualInputWh - storedChargeWh),
    dischargedWh,
    curtailedBusWh: Math.max(0, wattsToWattHours(surplusW, flow.hours) - actualInputWh),
    unmetBusWh,
    fullAfterMinutes,
    reserveAfterMinutes,
    firstUnmetAfterMinutes,
  };
}
