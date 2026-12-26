import { Spinner } from '@/lib/heroui';

export default function CalendarLoading() {
  return (
    <div className="flex min-h-[400px] items-center justify-center">
      <Spinner size="lg" label="Loading calendar..." />
    </div>
  );
}
