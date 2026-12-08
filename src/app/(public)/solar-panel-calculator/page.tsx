import { CalculatorPage, calculatorMetadata } from "../../../features/calculators/calculator-page";

export const metadata = calculatorMetadata("solar-panel-calculator");
export default function Page() {
  return <CalculatorPage slug="solar-panel-calculator" />;
}
