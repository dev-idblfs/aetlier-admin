'use client';

import Link from 'next/link';
import { format, isSameMonth } from 'date-fns';
import { cn } from '@/utils/cn';
import { describeItem, highlightStyle, statusStyle, toYmd } from './utils';

const MAX_CHIPS = 3;

/**
 * Month grid. On phones a day shows its appointment count and tapping it opens the
 * day view; on wider screens empty space in a day books that date.
 */
export default function MonthView({ date, days, itemsByDate, today, now, nextId, isCompact, onOpenDay, onBook }) {
  return (
    <div className="overflow-hidden rounded-xl border border-gray-200 bg-white">
      <div className="grid grid-cols-7 border-b border-gray-200 bg-gray-50" aria-hidden="true">
        {days.slice(0, 7).map((day) => (
          <div key={day.getDay()} className="px-1 py-2 text-center text-xs font-medium text-gray-500">
            {format(day, 'EEE')}
          </div>
        ))}
      </div>
      <ul className="grid grid-cols-7 gap-px bg-gray-200">
        {days.map((day) => {
          const ymd = toYmd(day);
          const items = itemsByDate.get(ymd) || [];
          const label = format(day, 'EEEE d MMMM');
          const canBook = Boolean(onBook) && !isCompact && ymd >= today;
          const count = `${items.length} appointment${items.length === 1 ? '' : 's'}`;
          return (
            <li
              key={ymd}
              className={cn(
                'relative min-h-16 min-w-0 p-1 sm:min-h-28',
                ymd === today ? 'bg-primary-50' : isSameMonth(day, date) ? 'bg-white' : 'bg-gray-50',
              )}
            >
              <button
                type="button"
                className="absolute inset-0 hover:bg-primary-50/50 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary-500"
                aria-label={canBook ? `Book an appointment on ${label}` : `Open ${label}, ${count}`}
                onClick={() => (canBook ? onBook(ymd) : onOpenDay(ymd))}
              />
              <div className="pointer-events-none relative flex flex-col items-center gap-1 sm:items-stretch">
                <button
                  type="button"
                  className={cn(
                    'pointer-events-auto hidden h-7 w-7 items-center justify-center self-start rounded-full text-xs font-medium hover:bg-gray-100 sm:flex',
                    ymd === today ? 'bg-primary-600 text-white hover:bg-primary-700' : 'text-gray-700',
                  )}
                  aria-label={`Open ${label}, ${count}`}
                  aria-current={ymd === today ? 'date' : undefined}
                  onClick={() => onOpenDay(ymd)}
                >
                  {format(day, 'd')}
                </button>
                <span
                  aria-hidden="true"
                  className={cn(
                    'flex h-7 w-7 items-center justify-center rounded-full text-xs font-medium sm:hidden',
                    ymd === today ? 'bg-primary-600 text-white' : 'text-gray-700',
                  )}
                >
                  {format(day, 'd')}
                </span>
                {items.length > 0 && (
                  <span aria-hidden="true" className="rounded-full bg-primary-100 px-1.5 text-[11px] font-medium text-primary-800 sm:hidden">
                    {items.length}
                  </span>
                )}
                <div className="hidden min-w-0 flex-col gap-0.5 sm:flex">
                  {items.slice(0, MAX_CHIPS).map((item) => (
                    <Link
                      key={item.id}
                      href={`/appointments/${item.id}`}
                      aria-label={describeItem(item)}
                      title={describeItem(item)}
                      className={cn('pointer-events-auto block truncate rounded border-l-2 px-1 py-0.5 text-[11px]', statusStyle(item.status), highlightStyle(item, { nextId, now }))}
                    >
                      {item.time} {item.patient_name}
                    </Link>
                  ))}
                  {items.length > MAX_CHIPS && (
                    <button
                      type="button"
                      className="pointer-events-auto self-start px-1 text-[11px] font-medium text-primary-700 hover:underline"
                      onClick={() => onOpenDay(ymd)}
                    >
                      +{items.length - MAX_CHIPS} more
                    </button>
                  )}
                </div>
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
