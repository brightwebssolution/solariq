export function EnergyIllustration() {
  return (
    <figure className="energy-illustration">
      <figcaption>
        <span className="illustration-label">Illustrative 24-hour profile</span>
        <strong>A day on solar</strong>
      </figcaption>
      <svg viewBox="0 0 420 190" role="img" aria-labelledby="energy-illustration-title">
        <title id="energy-illustration-title">
          Illustration of solar power rising during daylight and demand continuing after sunset.
        </title>
        <path
          d="M22 25h376M22 65h376M22 105h376M22 145h376M22 24v121m94-121v121m94-121v121m94-121v121m94-121v121"
          fill="none"
          stroke="#385167"
          strokeWidth="1"
        />
        <path
          d="M22 145h79c20 0 30-26 48-58s43-58 61-58 46 29 64 61 31 55 49 55h75Z"
          fill="#153a39"
        />
        <path
          d="M22 145h79c20 0 30-26 48-58s43-58 61-58 46 29 64 61 31 55 49 55h75"
          fill="none"
          stroke="#65e5ac"
          strokeWidth="3"
        />
        <path
          d="M22 125h57v-15h51v-9h93v12h62V92h58v14h55"
          fill="none"
          stroke="#ffc76e"
          strokeWidth="2.5"
          strokeDasharray="6 5"
        />
        <g fill="#bed1e1" fontSize="11" fontFamily="system-ui,sans-serif" textAnchor="middle">
          <text x="22" y="170">
            00:00
          </text>
          <text x="116" y="170">
            06:00
          </text>
          <text x="210" y="170">
            12:00
          </text>
          <text x="304" y="170">
            18:00
          </text>
          <text x="398" y="170">
            24:00
          </text>
        </g>
      </svg>
      <div className="illustration-key">
        <span>Solar generation</span>
        <span>Appliance demand</span>
      </div>
    </figure>
  );
}
