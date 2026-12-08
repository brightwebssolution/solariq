import { jsPDF } from "jspdf";
import { calculatorLabels, type Draft } from "../calculators/draft";
import type { CalculatorReport } from "../calculators/orchestration";
import {
  recommendations,
  reportAssumptions,
  resultsMetrics,
  warningText,
} from "../calculators/report-content";

function printable(value: string) {
  return value
    .normalize("NFC")
    .replace(/[\u2010-\u2015]/g, "-")
    .replace(/[\p{Cc}\p{Cf}]/gu, " ")
    .replace(
      /[^\p{Script=Latin}\p{Script=Greek}\p{Script=Cyrillic}\p{Script=Common}\p{Script=Inherited}]/gu,
      "?",
    );
}

async function getFont() {
  const response = await fetch("/fonts/NotoSans-Regular.ttf");
  if (!response.ok) throw new Error("The report font could not load.");
  const file = new Uint8Array(await response.arrayBuffer());
  if (file.length > 1_000_000) throw new Error("The font exceeds the report size limit.");
  let binary = "";
  for (const byte of file) binary += String.fromCharCode(byte);
  return btoa(binary);
}

export async function createPdf(draft: Draft, report: CalculatorReport) {
  const doc = new jsPDF({ unit: "mm", format: "a4", compress: true, putOnlyUsedFonts: true });
  doc.addFileToVFS("NotoSans-Regular.ttf", await getFont());
  doc.addFont("NotoSans-Regular.ttf", "NotoSans", "normal");
  doc.setFont("NotoSans", "normal");
  doc.setProperties({
    title: "SolarIQ " + calculatorLabels[draft.mode] + " report",
    author: "SolarIQ by Bright Webs",
  });
  const margin = 17;
  const width = 210 - margin * 2;
  let y = 0;

  function beginPage() {
    doc.setFillColor(15, 23, 42);
    doc.rect(0, 0, 210, 25, "F");
    doc.setTextColor(255, 255, 255);
    doc.setFontSize(17);
    doc.text("SolarIQ", margin, 12);
    doc.setFontSize(9);
    doc.text("Bright Webs  |  Energy planning report", margin, 19);
    doc.setTextColor(15, 23, 42);
    y = 34;
  }

  function line(raw: string, title = false) {
    doc.setFontSize(title ? 12 : 9.5);
    const rows = doc.splitTextToSize(printable(raw), width) as string[];
    for (const row of rows) {
      if (y > 273) {
        doc.addPage();
        beginPage();
        doc.setFontSize(title ? 12 : 9.5);
      }
      doc.text(row, margin, y);
      y += title ? 6.5 : 4.9;
    }
  }
  function heading(title: string) {
    if (y > 264) {
      doc.addPage();
      beginPage();
    }
    y += 3;
    line(title, true);
  }
  beginPage();
  line(calculatorLabels[draft.mode], true);
  line("Generated " + new Intl.DateTimeFormat("en", { dateStyle: "long" }).format(new Date()));
  for (const member of report.members) {
    heading(member.label);
    for (const [label, value] of resultsMetrics(member)) line(label + "   " + value);
    heading("Assumptions and versions");
    for (const [label, value] of reportAssumptions(member)) line(label + "   " + value);
    const input = member.calculation.input;
    if ("battery" in input) {
      line("Battery chemistry   " + input.battery.chemistry);
      if (input.battery.maxDischargeW !== undefined)
        line("Battery discharge limit   " + input.battery.maxDischargeW + " W");
      if (input.battery.maxChargeInputW !== undefined)
        line("Charger input limit   " + input.battery.maxChargeInputW + " W");
    }
    if ("source" in input && input.source) line("Solar input mode   " + input.source.kind);
    if (member.calculation.warnings.length > 0) {
      heading("Warnings");
      for (const warning of member.calculation.warnings) line(warningText[warning]);
    }
    for (const recommendation of recommendations(member)) line(recommendation);
  }
  if (report.scenarios.length) {
    heading("Runtime scenarios");
    for (const scenario of report.scenarios)
      line(
        scenario.label +
          "   " +
          (scenario.hours === null
            ? "Unavailable"
            : new Intl.NumberFormat("en", { maximumFractionDigits: 2 }).format(scenario.hours) +
              " h"),
      );
  }
  if (draft.loads.length) {
    heading("Appliance inputs");
    draft.loads.forEach((load, index) => {
      const windows = [{ start: load.start, end: load.end }, ...(load.extraWindows ?? [])];
      const timing = load.scheduled
        ? windows.map(({ start, end }) => start + "–" + end).join(", ")
        : "all day";
      line(
        (load.name.trim() || "Appliance " + (index + 1)) +
          "   " +
          load.quantity +
          " × " +
          load.watts +
          " W " +
          load.output.toUpperCase() +
          "   " +
          (load.powerKind === "rated" ? load.duty + "% duty" : "measured average") +
          "   " +
          timing +
          (load.surge ? "   Startup " + load.surge + " W" : ""),
      );
    });
  }
  heading("Limitations");
  line(
    "Use this estimate for planning. Verify equipment limits, operating conditions and installation requirements with a qualified professional.",
  );
  const pages = doc.getNumberOfPages();
  for (let page = 1; page <= pages; page++) {
    doc.setPage(page);
    doc.setFontSize(8.5);
    doc.setTextColor(71, 85, 105);
    doc.text("SolarIQ by Bright Webs", margin, 286);
    doc.text("Page " + page + " of " + pages, 210 - margin, 286, { align: "right" });
  }
  return doc.output("blob");
}
