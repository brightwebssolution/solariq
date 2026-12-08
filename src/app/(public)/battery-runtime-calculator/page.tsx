import { CalculatorPage, calculatorMetadata } from "../../../features/calculators/calculator-page";

export const metadata = calculatorMetadata("battery-runtime-calculator");
export default function Page() {
  return <CalculatorPage slug="battery-runtime-calculator" />;
}
