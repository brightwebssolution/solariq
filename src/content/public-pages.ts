export const tools = [
  {
    slug: "battery-runtime-calculator",
    mode: "runtime",
    title: "Battery runtime",
    teaser: "Estimate how long a battery or power station can run your appliances.",
    icon: "battery",
  },
  {
    slug: "solar-panel-calculator",
    mode: "solar",
    title: "Solar generation",
    teaser: "Estimate daily solar energy or check a reading from your equipment.",
    icon: "sun",
  },
  {
    slug: "solar-battery-calculator",
    mode: "simulation",
    title: "Solar + battery",
    teaser: "Model a day of solar, charging, loads and battery reserve.",
    icon: "flow",
  },
  {
    slug: "solar-system-sizing",
    mode: "sizing",
    title: "System sizing",
    teaser: "Estimate the battery, panels and inverter needed for your plan.",
    icon: "grid",
  },
  {
    slug: "compare",
    mode: "compare",
    title: "Compare systems",
    teaser: "Put two configurations side by side using the same schedule and loads.",
    icon: "compare",
  },
] as const;

export type CalculatorMode = (typeof tools)[number]["mode"];
type PublicPage = {
  title: string;
  description: string;
  sections: readonly (readonly [title: string, copy: string])[];
  mode?: CalculatorMode;
};
export const pages = {
  "battery-runtime-calculator": {
    title: "Battery runtime calculator",
    description:
      "Estimate battery backup time from capacity, state of charge, appliance demand and inverter losses.",
    mode: "runtime",
    sections: [
      [
        "How runtime is estimated",
        "Available battery energy in Wh divided by battery-side demand in W gives runtime in hours. Battery-side demand includes AC and DC conversion losses and any enabled overhead.",
      ],
      [
        "Worked example",
        "A battery with 960 Wh available, a 100 W AC appliance, 90% conversion efficiency and 10 W of inverter idle draw has an estimated runtime of 7.93 hours. A 5% reserve on the same full battery brings it to 7.53 hours.",
      ],
      [
        "Read your equipment limits",
        "A theoretical energy estimate is separate from an inverter's continuous rating, startup surge and the battery's discharge limit. Use the manufacturer’s specifications where available.",
      ],
    ],
  },
  "solar-panel-calculator": {
    title: "Solar panel calculator",
    description:
      "Estimate daily solar energy from panel capacity and peak sun hours, or interpret measured solar input.",
    mode: "solar",
    sections: [
      [
        "Estimate a daily total",
        "Array watts × peak sun hours × the solar generation factor gives modeled daily energy at the DC bus. A 400 W array at 4.5 peak sun hours and a 75% factor gives 1,350 Wh or 1.35 kWh.",
      ],
      [
        "Power and energy",
        "A reading in W describes power at an instant. Daily generation in Wh or kWh describes energy over time. Peak sun hours describe equivalent full-sun energy across the day.",
      ],
      [
        "Record the measurement point",
        "Panel output, controller output at the DC bus and energy stored by a battery have different loss boundaries. Charging energy depends on simultaneous loads, charger efficiency, power limits and battery headroom.",
      ],
    ],
  },
  "solar-battery-calculator": {
    title: "Solar and battery calculator",
    description:
      "Simulate a day of solar generation, scheduled AC and DC demand, battery charging and reserve events.",
    mode: "simulation",
    sections: [
      [
        "Follow energy through the system",
        "Solar first serves active demand at the shared DC bus. Surplus charges the battery up to its power and storage limits. The battery serves deficits while energy remains above reserve.",
      ],
      [
        "Worked example",
        "With 300 W at the bus, 100 W of demand, a 150 W charger input cap and 95% charging efficiency, one hour adds 142.5 Wh to storage, loses 7.5 Wh during charging and curtails 50 Wh.",
      ],
      [
        "Choose a profile",
        "The modeled profile places generation in an explicit daylight window. A measured profile requires average power samples covering the full day. A battery-side reading alone cannot establish available shared-bus solar.",
      ],
    ],
  },
  "solar-system-sizing": {
    title: "Solar system sizing calculator",
    description:
      "Estimate nominal and usable battery capacity, solar array size and inverter continuous output from your loads.",
    mode: "sizing",
    sections: [
      [
        "Start with demand",
        "A backup target of five hours at a 200 W battery-side load needs 1,000 Wh of discharge energy. Nominal battery capacity also has to account for usable fraction, reserve and the capacity factor.",
      ],
      [
        "Estimate the panel and inverter ratings",
        "Daily bus demand, battery-served energy and charging efficiency determine required solar yield. The inverter estimate uses simultaneous running AC demand with your selected headroom. Startup surge is evaluated separately.",
      ],
      [
        "Prepare for equipment review",
        "These are planning estimates. An installer should verify inverter and battery compatibility, voltage and current limits, protection and installation requirements.",
      ],
    ],
  },
  compare: {
    title: "Compare solar and battery systems",
    description:
      "Compare two systems on the same loads, solar assumptions and schedule, with differences shown side by side.",
    mode: "compare",
    sections: [
      [
        "Start from a common baseline",
        "The two systems use the same appliances, operating schedule, solar conditions and conversion assumptions. Change battery or solar capacity independently to isolate the effect of each difference.",
      ],
      [
        "Read the whole day",
        "A system with more battery capacity can carry more energy into the evening. Daytime curtailment, lost energy and end-of-day charge show how much of that capacity the modeled profile can use.",
      ],
    ],
  },
  "appliance-wattage-guide": {
    title: "Appliance wattage and power consumption guide",
    description:
      "Browse editable starting wattages, understand duty cycle and learn when to check the equipment label.",
    sections: [
      [
        "Read the label",
        "Start with the manufacturer’s input power rating or use a plug-in meter on suitable equipment. Energy labels may give daily or yearly kWh. Use a comparable measurement interval when entering average power.",
      ],
      [
        "Allow for cycling",
        "Refrigerators, freezers and air conditioners cycle as conditions change. Enter rated watts with a measured or illustrative duty cycle, or enter a measured average directly. Check compressor and motor startup demand separately.",
      ],
    ],
  },
  "how-it-works": {
    title: "How SolarIQ calculations work",
    description:
      "Read the assumptions behind SolarIQ runtime, daily solar estimates, system sizing and the shared-bus model.",
    sections: [
      [
        "Start with units",
        "Watts measure the rate of energy use. Watt-hours measure stored or delivered energy. A 60 W load operating for four hours uses 240 Wh before conversion losses.",
      ],
      [
        "Battery capacity and inverter output",
        "Kilowatts measure power and kilowatt-hours measure energy. A 1,000 W inverter can supply up to its rated power under specified conditions. Its battery may store more or less than 1,000 Wh. Manufacturer-rated capacity, current charge and the reserve determine what energy is available for discharge.",
      ],
      [
        "Why delivered energy varies",
        "AC and DC conversion use some energy. Inverter idle draw continues whenever the inverter is active and can account for more of the battery at low appliance loads. A battery reserve remains stored. Manufacturers may quote runtime at different loads, temperatures or discharge limits.",
      ],
      [
        "Follow the calculation",
        "Runtime uses available battery energy divided by battery-side demand. Solar generation depends on array power, peak sun hours and your generation factor. The day simulation integrates changing loads and solar power, respecting battery reserve and charging limits.",
      ],
      [
        "Review your assumptions",
        "Compare measured data and manufacturer limits with the editable planning defaults. Results identify missing equipment ratings and model limitations, including uncertainty about startup surge and partial power supply.",
      ],
    ],
  },
  about: {
    title: "About SolarIQ by Bright Webs",
    description:
      "Learn who SolarIQ is for and how this free solar and battery planning platform handles estimates.",
    sections: [
      [
        "Know your power before you buy",
        "SolarIQ helps people estimate backup time, solar generation and equipment requirements before they compare products. The tools are free to use with no account.",
      ],
      [
        "Built for practical planning",
        "Homeowners can plan backup for essential loads. Businesses can compare working-hour schedules. Portable power station buyers can compare usable capacity and inverter overhead. Installers can use the outputs as a planning brief for an equipment review.",
      ],
    ],
  },
  contact: {
    title: "Contact SolarIQ",
    description:
      "Find the SolarIQ developer and learn what information helps explain a calculation or accessibility issue.",
    sections: [
      [
        "SolarIQ by Bright Webs",
        "Bright Webs develops SolarIQ. A public support address and response policy are pending launch approval.",
      ],
      [
        "Document an issue",
        "Record the calculator, inputs, engine version, expected result and the result you saw. If you’re reporting an accessibility issue, note the browser, assistive technology and steps that reproduce it. Remove personal information before sharing an example.",
      ],
    ],
  },
  privacy: {
    title: "SolarIQ privacy information",
    description:
      "Understand how calculator inputs, browser saves, share links and exported files are handled.",
    sections: [
      [
        "Calculator inputs",
        "Calculations run in your browser. Saving stores a configuration in that browser. Use Delete saved configuration to remove a saved setup, and clear site data in browser settings to remove offline assets.",
      ],
      [
        "Sharing and downloads",
        "A share link includes the calculation setup in its URL fragment and omits custom appliance names. Anyone with the link can read the settings. PDF reports may include appliance labels. Store and share downloaded files with care.",
      ],
      [
        "Optional accounts",
        "Where enabled, Supabase Auth handles your email address, authentication credentials and session. Google sign-in shares basic identity information with SolarIQ when you choose it. SolarIQ uses an account identifier to protect cloud records and does not upload guest configurations when you sign in.",
      ],
      [
        "Account deletion",
        "The account page offers deletion after you confirm your request with an email code. Deleting your account removes its identity and related records from the active SolarIQ database. Your browser saves, downloaded files, Google account and independently retained backup copies follow their own retention rules.",
      ],
      [
        "Launch policy",
        "The formal privacy policy, hosting-log retention and contact channel are pending launch review.",
      ],
    ],
  },
  terms: {
    title: "SolarIQ terms and estimate limitations",
    description:
      "Review how to use SolarIQ estimates and what to verify before purchasing or installing equipment.",
    sections: [
      [
        "Use estimates for planning",
        "Results are based on your inputs and the stated assumptions. Confirm actual demand, battery specifications, surge ratings and solar conditions before relying on an estimate.",
      ],
      [
        "Verify before installation",
        "Have a qualified professional check wiring, protection, equipment ratings and local installation requirements. A downloaded report summarizes a calculation for planning.",
      ],
      [
        "Launch terms",
        "Formal terms of use and the associated legal contact are pending launch review.",
      ],
    ],
  },
} as const satisfies Record<string, PublicPage>;

export type PublicSlug = keyof typeof pages;
export const publicPaths = ["/", ...Object.keys(pages).map((slug) => "/" + slug)];
export const calculatorPaths = tools.map(({ slug }) => "/" + slug);

export function isPublicSlug(value: string): value is PublicSlug {
  return Object.hasOwn(pages, value);
}
