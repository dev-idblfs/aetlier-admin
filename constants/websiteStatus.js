/**
 * Website status of a service, as computed by the backend (`website_status` in
 * aetlier-backend/app/services/clinic_catalog_service.py). The admin only displays it.
 * Publishing stays a deliberate step: an active service goes live only after
 * "Published on website" is on, which needs the publish fields.
 */

export const WEBSITE_STATUS = {
  LIVE: 'live',
  READY: 'ready',
  NEEDS_COPY: 'needs_copy',
  CATEGORY_HIDDEN: 'category_hidden',
  INACTIVE: 'inactive',
};

export const WEBSITE_STATUS_FILTERS = [
  { key: WEBSITE_STATUS.LIVE, label: 'Live on website' },
  { key: WEBSITE_STATUS.READY, label: 'Ready to publish' },
  { key: WEBSITE_STATUS.NEEDS_COPY, label: 'Needs publish fields' },
  { key: WEBSITE_STATUS.CATEGORY_HIDDEN, label: 'Hidden by category' },
  { key: WEBSITE_STATUS.INACTIVE, label: 'Inactive' },
];

/** Label, colour and hint for each status. */
export function describeWebsiteStatus(row) {
  const blockers = row?.publish_blockers || [];
  switch (row?.website_status) {
    case WEBSITE_STATUS.LIVE:
      return { label: 'Live on website', color: 'success', hint: 'Visible on aetlier.com and in search.' };
    case WEBSITE_STATUS.READY:
      return {
        label: 'Ready to publish',
        color: 'primary',
        hint: 'Turn on “Published on website” to show it on aetlier.com.',
      };
    case WEBSITE_STATUS.NEEDS_COPY:
      return {
        label: 'Needs publish fields',
        color: 'warning',
        hint: `Add before publishing: ${blockers.join(', ') || 'page copy'}.`,
      };
    case WEBSITE_STATUS.CATEGORY_HIDDEN:
      return {
        label: 'Hidden by category',
        color: 'warning',
        hint: 'Published, but its category is inactive, so the page is hidden.',
      };
    case WEBSITE_STATUS.INACTIVE:
      return { label: 'Inactive', color: 'default', hint: 'Not bookable and not on the website.' };
    default:
      return { label: 'Unknown', color: 'default', hint: '' };
  }
}

/** True when a list row matches the chosen status filter ('' = all). */
export function matchesWebsiteStatus(row, filterKey) {
  return !filterKey || row?.website_status === filterKey;
}
