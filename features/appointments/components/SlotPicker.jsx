'use client'

import { Spinner } from '@/lib/heroui'
import { cn } from '@/utils/cn'

/**
 * Touch-friendly time-slot grid (44px targets, wraps on narrow screens).
 * `slots` = array of { time: 'HH:MM' }.
 */
export default function SlotPicker({
  label = 'Time slot',
  slots = [],
  value,
  onChange,
  isLoading = false,
  emptyHint,
  noSlotsMessage = 'No open slots for this date.',
}) {
  return (
    <div className="min-w-0 space-y-1.5">
      <p className="text-sm font-medium text-gray-700">{label}</p>
      {emptyHint ? (
        <p className="text-xs text-gray-500">{emptyHint}</p>
      ) : isLoading ? (
        <Spinner size="sm" />
      ) : slots.length === 0 ? (
        <p className="text-xs text-danger">{noSlotsMessage}</p>
      ) : (
        <div className="grid grid-cols-3 gap-2 min-[420px]:grid-cols-4 sm:grid-cols-3 lg:grid-cols-4">
          {slots.map(({ time }) => (
            <button
              key={time}
              type="button"
              aria-pressed={value === time}
              onClick={() => onChange?.(time)}
              className={cn(
                'min-h-11 rounded-lg border px-2 text-sm font-medium',
                value === time
                  ? 'border-primary-500 bg-primary-50 text-primary-800'
                  : 'border-gray-200 text-gray-700 hover:border-gray-300',
              )}
            >
              {time}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
