import Link from 'next/link';
import type { Filters } from '@/lib/types';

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
      <label>
        From
        <input type="date" name="from" defaultValue={filters.from ?? ''} min={minDate ?? undefined} max={maxDate ?? undefined} />
      </label>
      <label>
        To
        <input type="date" name="to" defaultValue={filters.to ?? ''} min={minDate ?? undefined} max={maxDate ?? undefined} />
      </label>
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
