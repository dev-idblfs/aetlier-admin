/** Compact label/value grid for detail panels. `items`: [{ label, value }] (falsy values show —). */
export default function KeyValueGrid({ items = [], columns = 2 }) {
    const cols = { 1: 'sm:grid-cols-1', 2: 'sm:grid-cols-2', 3: 'sm:grid-cols-3', 4: 'sm:grid-cols-4' }[columns];
    return (
        <dl className={`grid grid-cols-1 ${cols} gap-x-6 gap-y-3`}>
            {items.map(({ label, value }) => (
                <div key={label} className="min-w-0">
                    <dt className="text-xs uppercase tracking-wide text-gray-500">{label}</dt>
                    <dd className="text-sm text-gray-900 break-words">
                        {value === 0 || value ? value : '—'}
                    </dd>
                </div>
            ))}
        </dl>
    );
}
