import { CalculatorPage, calculatorMetadata } from "../../../features/calculators/calculator-page";

export const metadata = calculatorMetadata("solar-battery-calculator");
export default function Page() {
  return <CalculatorPage slug="solar-battery-calculator" />;
}
