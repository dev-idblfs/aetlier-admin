/** Pure helpers shared by the package, sale and sitting screens. */

export const PACKAGE_FEATURE = 'session_packages';

export const formatInr = (value) => {
    const n = Number(value);
    return Number.isFinite(n) ? `₹${n.toLocaleString('en-IN', { maximumFractionDigits: 2 })}` : '—';
};

/** Sum of list prices for the picked services. */
export function listTotal(rows = [], services = []) {
    const prices = new Map(services.map((s) => [String(s.id), Number(s.price) || 0]));
    const total = rows.reduce((sum, row) => sum + (prices.get(String(row.service_id)) || 0) * (Number(row.quantity) || 0), 0);
    return Math.round(total * 100) / 100;
}

export const describeServices = (services = []) =>
    services.map((s) => `${s.quantity}× ${s.name}`).join(', ');

export function packageFormValues(pkg, defaults = {}) {
    return {
        name: pkg?.name || '',
        services: pkg?.services?.length
            ? pkg.services.map((s) => ({ service_id: String(s.id), quantity: s.quantity }))
            : [{ service_id: '', quantity: 1 }],
        final_price: pkg?.final_price != null ? String(Number(pkg.final_price)) : '',
        valid_for_days: pkg?.valid_for_days ? String(pkg.valid_for_days) : '',
        image_url: pkg?.image_url || '',
        description: pkg?.description || '',
        category: pkg?.category || '',
        terms_and_conditions: pkg?.terms_and_conditions || '',
        is_active: pkg?.is_active ?? true,
        is_template: pkg?.is_template ?? true,
        ...defaults,
    };
}

export function packagePayload(values, services = []) {
    const names = new Map(services.map((s) => [String(s.id), s.name]));
    const fallbackName = values.services
        .map((row) => names.get(String(row.service_id)))
        .filter(Boolean)
        .join(' + ');
    return {
        name: (values.name || fallbackName || 'Custom package').slice(0, 200),
        services: values.services.map((row) => ({ service_id: row.service_id, quantity: Number(row.quantity) })),
        final_price: Number(values.final_price),
        valid_for_days: values.valid_for_days ? Number(values.valid_for_days) : null,
        image_url: values.image_url || null,
        description: values.description || null,
        category: values.category || null,
        terms_and_conditions: values.terms_and_conditions || null,
        is_active: values.is_active,
        is_template: values.is_template,
    };
}

export const percentOff = (total, price) =>
    total > 0 && Number(price) > 0 && Number(price) < total ? Math.round((1 - Number(price) / total) * 100) : 0;

export const sittingCount = (rows = []) => rows.reduce((sum, row) => sum + (Number(row.quantity) || 0), 0);
