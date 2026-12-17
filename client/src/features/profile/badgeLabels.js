// Labels for the stored contributorBadge values. The badge is earned by sharing experiences,
// not by any identity or medical check, so no label claims "verified".
export const BADGE_LABELS = { verified: 'Top Contributor', contributor: 'Community Hero', new: 'New Member' }
export const badgeLabel = (badge) => BADGE_LABELS[badge] || BADGE_LABELS.new
