/**
 * Brand features (GET /api/settings/features): what is hidden when a feature is not effective, and
 * the zod schemas built from each feature's `config_schema`. Pure, so it is unit tested.
 */
import { z } from 'zod';

/** Admin page -> brand feature key. Coin UI inside other pages is gated with `isFeatureOn('coins')`. */
export const FEATURE_BY_HREF = {
  '/vouchers': 'vouchers',
  '/campaigns': 'campaigns',
  '/packages': 'session_packages',
};

export function featureForPath(path) {
  if (!path) return null;
  const normalized = path.replace(/\/$/, '') || '/';
  const prefix = Object.keys(FEATURE_BY_HREF).find(
    (href) => normalized === href || normalized.startsWith(`${href}/`),
  );
  return prefix ? FEATURE_BY_HREF[prefix] : null;
}

/** Off only when the list says so: unknown keys and a list that failed to load hide nothing. */
export const isFeatureOn = (items, key) =>
  items?.find((item) => item.key === key)?.effective !== false;

/**
 * Drops nav items for which `isHidden(href)` is true. A section stays while it has a visible child,
 * without its own link when that is hidden.
 */
export function filterNavTree(items, isHidden) {
  const result = [];
  for (const item of items || []) {
    const hidden = Boolean(item.href) && isHidden(item.href);
    const children = item.children?.length ? filterNavTree(item.children, isHidden) : [];
    if (children.length > 0) {
      result.push({ ...item, href: hidden ? null : item.href, children });
    } else if (item.href && !hidden) {
      result.push({ ...item, children: undefined });
    }
  }
  return result;
}

export const filterNavItemsByFeature = (items, features) =>
  filterNavTree(items, (href) => {
    const key = featureForPath(href);
    return key !== null && !isFeatureOn(features, key);
  });

const isNumeric = (field) => field.type === 'integer' || field.type === 'number';

/** Text from a number input -> number; blank -> `blank`. */
const fromInput = (blank) => (value) => {
  if (value === '' || value === null || value === undefined) return blank;
  return Number(value);
};

function numberSchema(field) {
  let schema = z.number({ error: 'Enter a number' });
  if (field.type === 'integer') schema = schema.int('Enter a whole number');
  return schema;
}

/** Schema for a brand's config form: every value is required and within the platform's limits. */
export function buildConfigSchema(fields = []) {
  return z.object(Object.fromEntries(fields.map((field) => {
    if (!isNumeric(field)) return [field.name, z.boolean()];
    let schema = numberSchema(field);
    if (field.min !== null && field.min !== undefined) schema = schema.min(field.min, `Minimum is ${field.min}`);
    if (field.max !== null && field.max !== undefined) schema = schema.max(field.max, `Maximum is ${field.max}`);
    return [field.name, z.preprocess(fromInput(undefined), schema)];
  })));
}

export function configDefaults(fields = [], config = {}) {
  return Object.fromEntries(fields.map((field) => {
    const value = config[field.name] ?? field.default;
    if (!isNumeric(field)) return [field.name, Boolean(value)];
    return [field.name, value === null || value === undefined ? '' : String(value)];
  }));
}

export const limitFields = (fields = []) => fields.filter(isNumeric);

/** Schema for the platform's limit form: `{ name: { min, max } }`, blank meaning no bound. */
export function buildLimitSchema(fields = []) {
  return z.object(Object.fromEntries(limitFields(fields).map((field) => {
    const bound = z.preprocess(fromInput(null), numberSchema(field).nullable());
    const range = z.object({ min: bound, max: bound }).refine(
      ({ min, max }) => min === null || max === null || min <= max,
      { message: 'Maximum must not be below the minimum', path: ['max'] },
    );
    return [field.name, range];
  })));
}

export function limitDefaults(fields = []) {
  const text = (value) => (value === null || value === undefined ? '' : String(value));
  return Object.fromEntries(
    limitFields(fields).map((field) => [field.name, { min: text(field.min), max: text(field.max) }]),
  );
}
