import { AttentionPanel } from '@/components/AttentionPanel';
import { DataQualityPanel } from '@/components/DataQualityPanel';
import { FilterBar } from '@/components/FilterBar';
import { KpiTiles } from '@/components/KpiTiles';
import { ServiceTable } from '@/components/ServiceTable';
import { ThemeToggle } from '@/components/ThemeToggle';
import { api } from '@/lib/api';
import { isFiltered, parseFilters } from '@/lib/filters';
import { shortDate } from '@/lib/format';
import { cookies } from 'next/headers';

export const dynamic = 'force-dynamic';

type Props = { searchParams: Promise<Record<string, string | string[] | undefined>> };

export default async function Page({ searchParams }: Props) {
  const params = await searchParams;
  const [services, full, quality] = await Promise.all([api.services(), api.fullSummary(), api.dataQuality()]);
  const filters = parseFilters(params, services);
  const summary = isFiltered(filters) ? await api.summary(filters) : full;
  const theme = (await cookies()).get('theme')?.value === 'dark' ? 'dark' : 'light';

  return (
    <main>
      <header className="page-header">
        <div>
          <h1>Service health</h1>
          <p className="muted">
            Data runs {shortDate(full.range.from)} to <strong>{shortDate(full.range.to)} 2026</strong> · {services.length} services
            {isFiltered(filters) && ` · showing ${summary.range.days} days${filters.service ? ` of ${filters.service}` : ''}${filters.q ? ` matching “${filters.q}”` : ''}`}
          </p>
        </div>
        <ThemeToggle initial={theme} />
      </header>
      <FilterBar filters={filters} services={services} minDate={full.range.from} maxDate={full.range.to} />
      <KpiTiles summary={summary} quality={quality} />
      <AttentionPanel summary={summary} />
      <ServiceTable summary={summary} />
      <DataQualityPanel quality={quality} />
    </main>
  );
}
