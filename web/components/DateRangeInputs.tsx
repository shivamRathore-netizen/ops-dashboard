'use client';

import { useState } from 'react';

interface Props {
  defaultFrom?: string;
  defaultTo?: string;
  min?: string | null;
  max?: string | null;
}

/**
 * Keeps the range valid while the user edits it:
 * - "To" can't be set before "From" (min attribute + browser validation on submit).
 * - Moving "From" past "To" pulls "To" forward to match.
 */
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
