"use client";

import { useState } from "react";

type Ratings = { capacityWh: number; continuousAcW: number };
export function PersonalEquipmentFields({
  options,
  existing,
}: {
  options?: { id: string; title: string; ratings: Ratings }[];
  existing?: Ratings & { nickname: string; status: string };
}) {
  const [capacity, setCapacity] = useState(String(existing?.capacityWh ?? ""));
  const [output, setOutput] = useState(String(existing?.continuousAcW ?? ""));
  return (
    <>
      {options && (
        <label>
          Starting specification
          <select
            name="catalog"
            onChange={(event) => {
              const ratings = options.find(({ id }) => id === event.target.value)?.ratings;
              setCapacity(String(ratings?.capacityWh ?? ""));
              setOutput(String(ratings?.continuousAcW ?? ""));
            }}
          >
            <option value="">Custom equipment</option>
            {options.map(({ id, title }) => (
              <option key={id} value={id}>
                {title}
              </option>
            ))}
          </select>
        </label>
      )}
      <label>
        Nickname
        <input name="nickname" required maxLength={120} defaultValue={existing?.nickname} />
      </label>
      <label>
        Status
        <select name="status" defaultValue={existing?.status ?? "owned"}>
          <option value="owned">Owned</option>
          <option value="considering">Considering</option>
        </select>
      </label>
      <label>
        Capacity (Wh)
        <input
          name="capacity_wh"
          required
          type="number"
          min="0.000001"
          max="1000000"
          step="any"
          value={capacity}
          onChange={(event) => setCapacity(event.target.value)}
        />
      </label>
      <label>
        Continuous AC output (W)
        <input
          name="continuous_ac_w"
          required
          type="number"
          min="0.000001"
          max="1000000"
          step="any"
          value={output}
          onChange={(event) => setOutput(event.target.value)}
        />
      </label>
    </>
  );
}
