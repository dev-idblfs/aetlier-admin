'use client';

/** Google-style search result preview for a public page. Pure: renders its props. */
export default function SeoSnippetPreview({ title, description, path, host = 'aetlier.com' }) {
    const crumbs = [host, ...(path || '').split('/').filter(Boolean)].join(' › ');
    return (
        <div className="rounded-lg border border-gray-100 p-3" aria-label="Search result preview">
            <p className="text-[#1a0dab] text-base truncate">{title || 'Page title'}</p>
            <p className="text-xs text-[#006621] truncate">{crumbs}</p>
            <p className="text-sm text-gray-600 line-clamp-2">{description || 'Meta description'}</p>
        </div>
    );
}

/** "37/70" style counter text for SEO inputs; flags when over the recommended length. */
export function lengthHint(value, max, example) {
    const length = (value || '').length;
    const over = length > max ? ' · too long, Google will truncate it' : '';
    return `${length}/${max}${over}${example ? ` · e.g. “${example}”` : ''}`;
}
