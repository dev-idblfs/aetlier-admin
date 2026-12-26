/** Today's visits above the calendar, with the next one highlighted and online visits joinable. */
'use client';

import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { Button } from '@/lib/heroui';
import { Video } from '@/lib/icons';
import { canJoinConsultation } from '@/utils/consultationJoinWindow';
import { openConsultationWindow } from '@/utils/openConsultationWindow';
import { cn } from '@/utils/cn';
import { describeItem, formatClock, highlightStyle, statusStyle } from './utils';

export default function TodayStrip({ todayItems, nextId, now }) {
  const router = useRouter();
  const joinable = todayItems.filter((item) =>
    canJoinConsultation({ ...item, preferred_date: item.date, preferred_time: item.time }),
  );
  const join = (id) => {
    if (openConsultationWindow(id).mode === 'same-tab') router.push(`/consultation/${id}`);
  };
  return (
    <section aria-label="Today's appointments" className="rounded-xl border border-gray-200 bg-white p-3">
      <h2 className="text-sm font-semibold text-gray-900">
        Today · {todayItems.length || 'no'} appointment{todayItems.length === 1 ? '' : 's'}
      </h2>
      {todayItems.length > 0 && (
        <ul className="mt-2 flex gap-2 overflow-x-auto p-0.5">
          {todayItems.map((item) => (
            <li key={item.id} className="shrink-0">
              <Link
                href={`/appointments/${item.id}`}
                aria-label={describeItem(item)}
                className={cn('block w-44 rounded-lg border-l-4 px-2 py-1.5 text-xs', statusStyle(item.status), highlightStyle(item, { nextId, now }))}
              >
                <span className="block font-semibold">
                  {formatClock(item.time)}{item.id === nextId ? ' · Next' : ''}
                </span>
                <span className="block truncate">{item.patient_name}</span>
                <span className="block truncate opacity-80">{item.service_name}</span>
              </Link>
            </li>
          ))}
        </ul>
      )}
      {joinable.length > 0 && (
        <div className="mt-2 flex flex-wrap gap-2">
          {joinable.map((item) => (
            <Button key={item.id} size="sm" color="warning" startContent={<Video className="h-4 w-4" />} className="min-h-11 bg-[#db924b] text-white sm:min-h-8" onPress={() => join(item.id)}>
              Join {item.patient_name}
            </Button>
          ))}
        </div>
      )}
    </section>
  );
}
