/** Live preview of the package being built, as the desk and the customer will see it. */
'use client';

import { useWatch } from 'react-hook-form';
import { ServiceThumbnail } from '@/components/ui';
import { formatInr, listTotal, percentOff, sittingCount } from '../packageUtils';

export default function PackageSummary({ control, services }) {
    const values = useWatch({ control });
    const names = new Map(services.map((s) => [String(s.id), s.name]));
    const rows = (values.services || []).filter((row) => names.has(String(row.service_id)));
    const total = listTotal(rows, services);
    const sittings = sittingCount(rows);
    const price = Number(values.final_price) || 0;
    const off = percentOff(total, price);
    const name = values.name || rows.map((r) => names.get(String(r.service_id))).join(' + ') || 'New package';

    return (
        <aside aria-label="Package preview" className="space-y-3 rounded-xl border border-gray-200 bg-white p-4">
            <div className="flex items-center gap-3">
                <ServiceThumbnail src={values.image_url} alt={name} />
                <p className="min-w-0 break-words text-sm font-semibold text-gray-900">{name}</p>
            </div>
            {rows.length ? (
                <ul className="space-y-1 text-sm text-gray-700">
                    {rows.map((row, index) => (
                        <li key={index} className="flex justify-between gap-2">
                            <span className="min-w-0 truncate">{names.get(String(row.service_id))}</span>
                            <span className="shrink-0 text-gray-500">× {Number(row.quantity) || 0}</span>
                        </li>
                    ))}
                </ul>
            ) : <p className="text-sm text-gray-500">No services picked yet.</p>}
            <div className="border-t border-gray-100 pt-3">
                <p className="text-2xl font-semibold text-gray-900">{price > 0 ? formatInr(price) : '—'}</p>
                {off > 0 ? (
                    <p className="text-xs text-green-700"><span className="text-gray-400 line-through">{formatInr(total)}</span> · {off}% off</p>
                ) : null}
                <p className="mt-1 text-xs text-gray-500">
                    {sittings} sitting{sittings === 1 ? '' : 's'} · {values.valid_for_days ? `valid ${values.valid_for_days} days` : 'no expiry'}
                </p>
                <p className="text-xs text-gray-500">{values.is_template ? 'Listed in the catalog' : 'One-off, not listed'}</p>
            </div>
        </aside>
    );
}
