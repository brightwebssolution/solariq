import { CalculatorPage, calculatorMetadata } from "../../../features/calculators/calculator-page";

export const metadata = calculatorMetadata("compare");
export default function Page() {
  return <CalculatorPage slug="compare" />;
}
