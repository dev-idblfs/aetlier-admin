'use client';

import Link from 'next/link';
import { format } from 'date-fns';
import { EmptyState, StatusBadge } from '@/components/ui';
import { getModeLabel } from '@/features/appointments/utils';
import { formatClock, parseYmd } from './utils';

export default function AgendaView({ itemsByDate }) {
  if (!itemsByDate.size) {
    return (
      <EmptyState
        title="No appointments"
        description="Nothing is booked in this period with these filters."
      />
    );
  }
  return (
    <div className="space-y-4">
      {[...itemsByDate].map(([date, items]) => (
        <section key={date} aria-labelledby={`agenda-${date}`}>
          <h2 id={`agenda-${date}`} className="mb-1.5 text-sm font-semibold text-gray-900">
            {format(parseYmd(date), 'EEEE, d MMMM')}
          </h2>
          <ul className="divide-y divide-gray-100 overflow-hidden rounded-xl border border-gray-200 bg-white">
            {items.map((item) => (
              <li key={item.id}>
                <Link
                  href={`/appointments/${item.id}`}
                  className="flex min-h-14 flex-wrap items-center gap-x-3 gap-y-1 px-3 py-2 hover:bg-gray-50"
                >
                  <span className="w-20 shrink-0 text-sm font-medium text-gray-900">{formatClock(item.time)}</span>
                  <span className="min-w-0 flex-1">
                    <span className="block truncate text-sm font-medium text-gray-900">{item.patient_name}</span>
                    <span className="block truncate text-xs text-gray-500">
                      {[item.service_name, item.doctor_name, getModeLabel(item.consultation_mode), `${item.duration_minutes} min`]
                        .filter(Boolean)
                        .join(' · ')}
                    </span>
                  </span>
                  <StatusBadge status={item.status} showIcon={false} />
                </Link>
              </li>
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
