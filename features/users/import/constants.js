/**
 * Shared constants for the admin user CSV import.
 * Field keys must match TARGET_FIELDS in aetlier-backend app/services/user_import_service.py.
 */

export const IMPORT_FIELDS = [
    { key: 'name', label: 'Full name', hint: 'Or map first and last name instead' },
    { key: 'first_name', label: 'First name' },
    { key: 'last_name', label: 'Last name' },
    { key: 'email', label: 'Email', hint: 'Email or phone is required' },
    { key: 'phone', label: 'Phone', hint: 'Email or phone is required' },
    { key: 'country_code', label: 'Country code', hint: 'e.g. +91, 44 or UK. Used for numbers without +' },
    { key: 'age', label: 'Age' },
    { key: 'date_of_birth', label: 'Date of birth', hint: 'YYYY-MM-DD or DD/MM/YYYY' },
    { key: 'gender', label: 'Gender', hint: 'male, female, other' },
    { key: 'city', label: 'City' },
];

export const DUPLICATE_OPTIONS = [
    { key: 'skip', label: 'Skip existing users' },
    { key: 'update_blank', label: 'Skip, but fill empty fields of existing users' },
];

const ROW_STATUS_LABELS = {
    preview: {
        created: { color: 'success', label: 'Will create' },
        updated: { color: 'primary', label: 'Will update' },
        skipped: { color: 'default', label: 'Skip' },
        failed: { color: 'danger', label: 'Error' },
    },
    committed: {
        created: { color: 'success', label: 'Created' },
        updated: { color: 'primary', label: 'Updated' },
        skipped: { color: 'default', label: 'Skipped' },
        failed: { color: 'danger', label: 'Error' },
    },
};

export function rowStatusStyle(status, dryRun) {
    const table = dryRun ? ROW_STATUS_LABELS.preview : ROW_STATUS_LABELS.committed;
    return table[status] || { color: 'default', label: status };
}

/** Drop unmapped (empty) entries so the backend sees only real choices. */
export function cleanMapping(mapping) {
    return Object.fromEntries(
        Object.entries(mapping || {}).filter(([, header]) => Boolean(header)),
    );
}
