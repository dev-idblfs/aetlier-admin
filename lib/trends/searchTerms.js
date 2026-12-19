/** Pure helpers for the trend search terms editor. */

export const TERM_GROUPS = [
  { key: 'skin', label: 'Skin', hint: 'Skin treatments, facials, peels and laser skin services.' },
  { key: 'hair', label: 'Hair', hint: 'Hair treatments and scalp services.' },
  { key: 'gynae', label: 'Gynae', hint: 'Add the treatment names here when they are ready.' },
  { key: 'location', label: 'Location', hint: 'Place words that the searches add to treatment names.' },
];

export const GROUP_KEYS = TERM_GROUPS.map((g) => g.key);

/** Group terms by key, keeping their order. Unknown groups are ignored. */
export function groupTerms(terms = []) {
  const grouped = Object.fromEntries(GROUP_KEYS.map((key) => [key, []]));
  for (const term of terms) {
    if (grouped[term.group]) grouped[term.group].push(term);
  }
  return grouped;
}

let counter = 0;
/** New term with a client id; the server keeps it as-is. */
export function makeTerm(group, text) {
  counter += 1;
  return {
    id: `t-${Date.now().toString(36)}-${counter}`,
    group,
    term: text.trim(),
    source_slug: null,
    source_label: 'Added by admin',
    enabled: true,
    priority: 100,
  };
}

/** True if this text already exists in the same group, ignoring case. */
export function isDuplicate(terms, group, text) {
  const needle = text.trim().toLowerCase();
  return terms.some((t) => t.group === group && t.term.trim().toLowerCase() === needle);
}
