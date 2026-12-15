const DAYS_PER_UNIT: Record<string, number> = { d: 1, w: 7, m: 30, y: 365 };

/**
 * Turns a free-text recovery time such as "10 days", "3 weeks" or "2 months" into days.
 * A bare number counts as days. Returns null when there is no number or the unit is unknown.
 * shortcut: a range such as "2-3 weeks" uses its first number; good enough for averages.
 */
export const recoveryDays = (text: unknown): number | null => {
    const match = typeof text === 'string' ? text.match(/(\d+(?:\.\d+)?)\s*([a-z]*)/i) : null;
    if (!match) return null;
    const unit = match[2]!.toLowerCase();
    const perUnit = unit ? DAYS_PER_UNIT[unit[0]!] : 1;
    return perUnit ? Math.round(Number(match[1]) * perUnit) : null;
};
