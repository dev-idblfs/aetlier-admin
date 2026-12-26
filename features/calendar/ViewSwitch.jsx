'use client';

import { cn } from '@/utils/cn';
import { VIEWS } from './utils';

export default function ViewSwitch({ view, onChange }) {
  return (
    <div role="group" aria-label="Appointment view" className="grid grid-cols-3 gap-1 rounded-xl bg-gray-100 p-1 sm:inline-grid sm:grid-cols-5">
      {VIEWS.map((option) => (
        <button
          key={option.key}
          type="button"
          aria-pressed={view === option.key}
          onClick={() => onChange(option.key)}
          className={cn(
            'min-h-11 whitespace-nowrap rounded-lg px-3 text-sm font-medium sm:min-h-9',
            view === option.key ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-600 hover:text-gray-900',
          )}
        >
          {option.label}
        </button>
      ))}
    </div>
  );
}
