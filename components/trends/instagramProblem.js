/** Why the Instagram connection cannot run hashtag search yet, or '' when it can. */
export function instagramProblem(ig) {
  if (!ig) return '';
  if (!ig.token_set) return 'No access token saved in Integrations';
  if (!ig.token_readable) return 'Saved token cannot be read; save it again';
  if (!ig.business_id_set) return 'Instagram business account ID missing';
  if (!ig.token_type_ok) return 'Needs a Facebook Login token (starts with EAA)';
  return '';
}
