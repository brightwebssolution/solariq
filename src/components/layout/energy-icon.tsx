const shapes = {
  bolt: "M13 2 4 14h7l-1 8 10-12h-7l1-8Z",
  battery: "M3 7h15v10H3z M19 10h2v4h-2 M7 12h7 M10.5 9v6",
  sun: "M17 12a5 5 0 1 1-10 0 5 5 0 1 1 10 0 M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5",
  flow: "M4 7h13l-3-3m3 3-3 3m6 7H7l3 3m-3-3 3-3",
  grid: "M4 5h16v12H4z M4 11h16 M12 5v12 M9 21h6m-3-4v4",
  compare: "M4 19h16 M7 16V8m5 8V5m5 11v-5",
  arrow: "M4 12h15m-7-7 7 7-7 7",
  menu: "M4 7h16M4 12h16M4 17h16",
} as const;

export function EnergyIcon({ name, size = 24 }: { name: keyof typeof shapes; size?: number }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="1.65"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
    >
      <path d={shapes[name]} />
    </svg>
  );
}
