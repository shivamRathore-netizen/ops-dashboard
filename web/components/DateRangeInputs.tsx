'use client';

import { useState } from 'react';

interface Props {
  defaultFrom?: string;
  defaultTo?: string;
  min?: string | null;
  max?: string | null;
}

export function DateRangeInputs({ defaultFrom = '', defaultTo = '', min, max }: Props) {
  const [from, setFrom] = useState(defaultFrom);
  const [to, setTo] = useState(defaultTo);

  const onFromChange = (value: string) => {
    setFrom(value);
    if (value && to && to < value) setTo(value);
  };

  return (
    <>
      <label>
        From
        <input
          type="date"
          name="from"
          value={from}
          min={min ?? undefined}
          max={to || max || undefined}
          onChange={(e) => onFromChange(e.target.value)}
        />
      </label>
      <label>
        To
        <input
          type="date"
          name="to"
          value={to}
          min={from || min || undefined}
          max={max ?? undefined}
          onChange={(e) => setTo(e.target.value)}
        />
      </label>
    </>
  );
}
