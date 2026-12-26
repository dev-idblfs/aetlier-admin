'use client';

import { Button, SearchableSelect } from '@/lib/heroui';
import { ChevronLeft, ChevronRight } from '@/lib/icons';
import SimpleSelect from '@/features/marketplace/components/SimpleSelect';
import { STATUS_OPTIONS } from '@/features/appointments/constants';
import { cn } from '@/utils/cn';
import { VIEWS } from './utils';

const withAll = (label, items) => [{ id: 'all', label }, ...items];

/** Period navigation, view switch and filters. `doctorItems` null hides that filter. */
export default function CalendarToolbar({
  title,
  view,
  onViewChange,
  onPrevious,
  onNext,
  onToday,
  filters,
  onFilterChange,
  doctorItems,
  serviceItems,
}) {
  return (
    <div className="space-y-2">
      <div className="flex flex-col gap-2 md:flex-row md:items-center md:justify-between">
        <div className="flex items-center gap-1">
          <Button isIconOnly size="sm" variant="flat" aria-label="Previous period" onPress={onPrevious}>
            <ChevronLeft className="h-4 w-4" />
          </Button>
          <Button size="sm" variant="flat" onPress={onToday}>Today</Button>
          <Button isIconOnly size="sm" variant="flat" aria-label="Next period" onPress={onNext}>
            <ChevronRight className="h-4 w-4" />
          </Button>
          <h2 aria-live="polite" className="ml-2 min-w-0 truncate text-base font-semibold text-gray-900">
            {title}
          </h2>
        </div>
        <div role="group" aria-label="Calendar view" className="grid grid-cols-4 gap-1 rounded-xl bg-gray-100 p-1">
          {VIEWS.map((option) => (
            <button
              key={option.key}
              type="button"
              aria-pressed={view === option.key}
              onClick={() => onViewChange(option.key)}
              className={cn(
                'min-h-11 rounded-lg px-3 text-sm font-medium sm:min-h-9',
                view === option.key ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-600 hover:text-gray-900',
              )}
            >
              {option.label}
            </button>
          ))}
        </div>
      </div>
      <div className="grid grid-cols-1 gap-2 sm:grid-cols-3">
        {doctorItems && (
          <SearchableSelect
            aria-label="Filter by doctor"
            placeholder="All doctors"
            items={withAll('All doctors', doctorItems)}
            selectedKey={filters.doctor_id}
            onSelectionChange={(key) => onFilterChange('doctor_id', key === 'all' ? '' : key || '')}
          />
        )}
        <SearchableSelect
          aria-label="Filter by service"
          placeholder="All services"
          items={withAll('All services', serviceItems)}
          selectedKey={filters.service_id}
          onSelectionChange={(key) => onFilterChange('service_id', key === 'all' ? '' : key || '')}
        />
        <SimpleSelect
          aria-label="Filter by status"
          value={filters.status || 'all'}
          onChange={(value) => onFilterChange('status', value === 'all' ? '' : value)}
          options={STATUS_OPTIONS}
        />
      </div>
    </div>
  );
}
