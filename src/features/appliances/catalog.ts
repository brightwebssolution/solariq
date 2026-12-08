export const catalogVersion = "1.0.0";
export const referenceGuide =
  "https://www.energy.gov/energysaver/estimating-appliance-and-home-electronic-energy-use";

type CatalogEntry = {
  id: string;
  name: string;
  category: string;
  watts: number;
  range?: readonly [min: number, max: number];
  output: "ac" | "dc";
  duty?: number;
  source?: { label: string; href: string };
  note: string;
};

export const catalog: readonly CatalogEntry[] = [
  {
    id: "led-bulb",
    name: "LED bulb",
    category: "Lighting",
    watts: 9,
    range: [5, 15],
    output: "ac",
    note: "Illustrative household bulb range. Check the actual input wattage.",
  },
  {
    id: "philips-a19-455507",
    name: "Philips A19 LED bulb",
    category: "Lighting",
    watts: 8.5,
    output: "ac",
    source: {
      label: "Philips product sheet",
      href: "https://www.assets.lighting.philips.com/is/content/PhilipsLighting/046677455507-pss-en_us",
    },
    note: "Manufacturer rating for model 046677455507 on 120 V. Match your own bulb and supply voltage.",
  },
  {
    id: "standing-fan",
    name: "Standing fan",
    category: "Cooling and ventilation",
    watts: 55,
    range: [30, 85],
    output: "ac",
    note: "Illustrative range across sizes and speeds. Check your fan at the speed you plan to use.",
  },
  {
    id: "air-conditioner",
    name: "Room air conditioner",
    category: "Cooling and ventilation",
    watts: 1100,
    range: [650, 2000],
    output: "ac",
    duty: 50,
    note: "Illustrative compressor load and duty. Outdoor temperature, thermostat and inverter control affect demand.",
  },
  {
    id: "fridge",
    name: "Refrigerator",
    category: "Refrigeration",
    watts: 150,
    range: [80, 250],
    output: "ac",
    duty: 30,
    note: "Illustrative running watts and duty. Meter over a typical day and verify startup surge separately.",
  },
  {
    id: "chest-freezer",
    name: "Chest freezer",
    category: "Refrigeration",
    watts: 170,
    range: [90, 300],
    output: "ac",
    duty: 35,
    note: "Illustrative compressor load and duty. Temperature, contents and door opening affect cycling.",
  },
  {
    id: "laptop",
    name: "Laptop and charger",
    category: "Computers and office",
    watts: 45,
    range: [20, 100],
    output: "ac",
    note: "Illustrative operating draw from an AC charger. Charging and heavy workloads can raise consumption.",
  },
  {
    id: "router",
    name: "Wi-Fi router and adapter",
    category: "Internet and networking",
    watts: 12,
    range: [5, 25],
    output: "ac",
    note: "Illustrative wall input. Check whether your adapter and router are on the AC or DC side.",
  },
  {
    id: "unifi-u6-lite",
    name: "UniFi U6 Lite access point",
    category: "Internet and networking",
    watts: 12,
    output: "dc",
    source: { label: "Ubiquiti tech specs", href: "https://techspecs.ui.com/unifi/wifi/u6-lite" },
    note: "Manufacturer maximum for the device’s PoE input. Include supply and switch losses separately.",
  },
  {
    id: "tv",
    name: "LED television",
    category: "Entertainment",
    watts: 65,
    range: [30, 150],
    output: "ac",
    note: "Illustrative range. Screen size, brightness and settings change measured watts.",
  },
  {
    id: "kettle",
    name: "Electric kettle",
    category: "Kitchen appliances",
    watts: 1800,
    range: [1000, 2400],
    output: "ac",
    note: "Illustrative heater rating. Enter a short operating schedule or omit from backup loads if unused.",
  },
  {
    id: "cctv",
    name: "CCTV camera",
    category: "Security equipment",
    watts: 8,
    range: [4, 15],
    output: "dc",
    note: "Illustrative per-camera DC power. Add recorder demand and conversion losses when applicable.",
  },
  {
    id: "water-pump",
    name: "Small water pump",
    category: "Water pumps",
    watts: 550,
    range: [250, 1100],
    output: "ac",
    note: "Illustrative running demand. Confirm pump input watts and motor startup with its manufacturer.",
  },
  {
    id: "clipper",
    name: "Hair clipper",
    category: "Small business",
    watts: 15,
    range: [8, 30],
    output: "ac",
    note: "Illustrative shop appliance. Use a scheduled window that reflects how long you operate it.",
  },
];
export const categories = [...new Set(catalog.map(({ category }) => category))];
export type ApplianceEntry = (typeof catalog)[number];

export function searchAppliances(query: string, category: string) {
  const term = query.trim().toLowerCase();
  return catalog.filter(
    (entry) =>
      (!category || category === entry.category) &&
      (entry.name + " " + entry.category).toLowerCase().includes(term),
  );
}
