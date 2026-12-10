import { formatInstant, humanize } from '../format';

/** Vertical status history (`[{ from_status, to_status, actor_type, reason, created_at }]`). */
export default function StatusTimeline({ events = [] }) {
    return (
        <ol className="mt-3 space-y-3 border-l border-gray-200 pl-4">
            {events.map((e, index) => (
                <li key={`${e.created_at}-${index}`} className="relative">
                    <span className="absolute -left-[21px] top-1.5 w-2.5 h-2.5 rounded-full bg-primary-400" />
                    <p className="text-sm text-gray-900">
                        {e.from_status ? `${humanize(e.from_status)} → ` : ''}<strong>{humanize(e.to_status)}</strong>
                    </p>
                    <p className="text-xs text-gray-500">
                        {formatInstant(e.created_at)} · {humanize(e.actor_type)}{e.reason ? ` · ${e.reason}` : ''}
                    </p>
                </li>
            ))}
        </ol>
    );
}
