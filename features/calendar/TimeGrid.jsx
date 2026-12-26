'use client';

import { useState } from 'react';
import Link from 'next/link';
import { format } from 'date-fns';
import { cn } from '@/utils/cn';
import {
  SLOT_MINUTES,
  describeItem,
  formatClock,
  gridBounds,
  highlightStyle,
  layoutDay,
  minutesOf,
  statusStyle,
  timeOf,
  toYmd,
} from './utils';

const SLOT_PX = 44;
const ARROWS = { ArrowUp: [0, -1], ArrowDown: [0, 1], ArrowLeft: [-1, 0], ArrowRight: [1, 0] };

/**
 * Week and day views. Empty slots are one tab stop; arrow keys move between them.
 */
export default function TimeGrid({ days, items, itemsByDate, today, now, nextId, onOpenDay, onBook }) {
  const [cursor, setCursor] = useState({ day: 0, row: 0 });
  const { start, end } = gridBounds(items);
  const rows = Array.from({ length: (end - start) / SLOT_MINUTES }, (_, index) => start + index * SLOT_MINUTES);
  const nowMinutes = minutesOf(now.slice(11));
  const firstBookable = days.findIndex((day) => toYmd(day) >= today);
  // The cursor can point outside a new range or at a past day; fall back to the first bookable day.
  const active = days[cursor.day] && toYmd(days[cursor.day]) >= today && cursor.row < rows.length
    ? cursor
    : { day: firstBookable, row: 0 };
  const columns = { gridTemplateColumns: `4rem repeat(${days.length}, minmax(0, 1fr))` };

  const moveFocus = (event, day, row) => {
    const step = ARROWS[event.key];
    if (!step) return;
    event.preventDefault();
    const target = event.currentTarget
      .closest('[data-time-grid]')
      ?.querySelector(`[data-slot="${day + step[0]}:${row + step[1]}"]`);
    target?.focus();
  };

  return (
    <div className="max-h-[70dvh] overflow-auto rounded-xl border border-gray-200 bg-white" data-time-grid>
      <div className={cn(days.length > 1 && 'min-w-[44rem]')}>
        <div className="sticky top-0 z-20 grid border-b border-gray-200 bg-gray-50" style={columns}>
          <div />
          {days.map((day) => {
            const ymd = toYmd(day);
            return (
              <button
                key={ymd}
                type="button"
                className="min-h-11 border-l border-gray-200 px-1 text-xs font-medium text-gray-700 hover:bg-gray-100"
                aria-label={`Open ${format(day, 'EEEE d MMMM')}`}
                aria-current={ymd === today ? 'date' : undefined}
                onClick={() => onOpenDay(ymd)}
              >
                <span className={cn('rounded-full px-2 py-1', ymd === today && 'bg-primary-600 text-white')}>
                  {format(day, 'EEE d')}
                </span>
              </button>
            );
          })}
        </div>
        <div className="grid" style={columns}>
          <div aria-hidden="true">
            {rows.map((minutes) => (
              <div key={minutes} className="pr-2 text-right text-[11px] text-gray-400" style={{ height: SLOT_PX }}>
                {minutes % 60 === 0 ? formatClock(timeOf(minutes)) : ''}
              </div>
            ))}
          </div>
          {days.map((day, dayIndex) => {
            const ymd = toYmd(day);
            const canBook = Boolean(onBook) && ymd >= today;
            return (
              <div key={ymd} className={cn('relative min-w-0 border-l border-gray-200', ymd === today && 'bg-primary-50/40')}>
                {ymd === today && nowMinutes >= start && nowMinutes < end ? (
                  <div
                    aria-hidden="true"
                    className="pointer-events-none absolute inset-x-0 z-20 border-t-2 border-red-500"
                    style={{ top: ((nowMinutes - start) / SLOT_MINUTES) * SLOT_PX }}
                  />
                ) : null}
                {rows.map((minutes, row) => {
                  const time = timeOf(minutes);
                  const line = cn('block w-full border-b', minutes % 60 === 0 ? 'border-gray-100' : 'border-gray-200');
                  return canBook ? (
                    <button
                      key={minutes}
                      type="button"
                      data-slot={`${dayIndex}:${row}`}
                      tabIndex={active.day === dayIndex && active.row === row ? 0 : -1}
                      className={cn(line, 'hover:bg-primary-50 focus-visible:bg-primary-50 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-primary-500')}
                      style={{ height: SLOT_PX }}
                      aria-label={`Book ${format(day, 'EEEE d MMMM')} at ${formatClock(time)}`}
                      onFocus={() => setCursor({ day: dayIndex, row })}
                      onKeyDown={(event) => moveFocus(event, dayIndex, row)}
                      onClick={() => onBook(ymd, time)}
                    />
                  ) : (
                    <div key={minutes} className={cn(line, ymd < today && 'bg-gray-50/60')} style={{ height: SLOT_PX }} />
                  );
                })}
                {layoutDay(itemsByDate.get(ymd) || []).map(({ item, start: from, end: to, lane, lanes }) => (
                  <Link
                    key={item.id}
                    href={`/appointments/${item.id}`}
                    aria-label={describeItem(item)}
                    title={describeItem(item)}
                    className={cn('absolute z-10 overflow-hidden rounded-md border border-white border-l-4 px-1 py-0.5 text-[11px] leading-tight shadow-sm focus-visible:z-20', statusStyle(item.status), highlightStyle(item, { nextId, now }))}
                    style={{
                      top: ((from - start) / SLOT_MINUTES) * SLOT_PX,
                      height: Math.max(((to - from) / SLOT_MINUTES) * SLOT_PX, 22),
                      // Leave a strip free on the right so a busy slot can still be booked.
                      left: `${(lane * 90) / lanes}%`,
                      width: `${90 / lanes}%`,
                    }}
                  >
                    <span className="block truncate font-semibold">{item.patient_name}</span>
                    <span className="block truncate">{item.time} · {item.service_name}</span>
                    {days.length === 1 && item.doctor_name ? <span className="block truncate">{item.doctor_name}</span> : null}
                  </Link>
                ))}
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
