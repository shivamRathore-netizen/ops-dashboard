import Link from 'next/link';
import type { Filters } from '@/lib/types';
import { DateRangeInputs } from './DateRangeInputs';

interface Props {
  filters: Filters;
  services: string[];
  minDate: string | null;
  maxDate: string | null;
}

/** A plain GET form: filters live in the URL, so any view can be bookmarked or shared. */
export function FilterBar({ filters, services, minDate, maxDate }: Props) {
  return (
    <form className="filters" method="get" action="/" role="search" aria-label="Filter the dashboard">
      <label>
        Service
        <select name="service" defaultValue={filters.service ?? ''}>
          <option value="">All services</option>
          {services.map((s) => (
            <option key={s} value={s}>
              {s}
            </option>
          ))}
        </select>
      </label>
      {/* key resets the inputs when the URL (applied filters) changes */}
      <DateRangeInputs key={`${filters.from}|${filters.to}`} defaultFrom={filters.from} defaultTo={filters.to} min={minDate} max={maxDate} />
      <label className="grow">
        Search
        <input type="search" name="q" placeholder="Service or region, e.g. gateway, eu-west" defaultValue={filters.q ?? ''} maxLength={100} />
      </label>
      <div className="filter-actions">
        <button type="submit">Apply</button>
        <Link href="/">Reset</Link>
      </div>
    </form>
  );
}
