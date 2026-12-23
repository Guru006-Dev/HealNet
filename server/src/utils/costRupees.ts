const PER_UNIT: Record<string, number> = { k: 1e3, thousand: 1e3, lakh: 1e5, lac: 1e5, crore: 1e7 };
const AMOUNT = '(\\d+(?:\\.\\d+)?)\\s*(?:(k|thousand|lakh|lac|crore)s?)?';
const CURRENCY = '(?:₹|rs\\.?|inr)?\\s*';
const COST = new RegExp(`^(?:about|approx\\.?|around|~)?\\s*${CURRENCY}${AMOUNT}(?:\\s*(?:-|–|to)\\s*${CURRENCY}${AMOUNT})?\\s*(?:rs|inr|rupees)?\\s*(?:/-)?$`, 'i');

/**
 * Turns a free-text cost such as "₹25,000", "1.5 lakh" or "50000-80000" (the middle of the range) into rupees.
 * Returns null for anything else, such as "medium" or "500 per day", rather than guess.
 */
export const costRupees = (text: unknown): number | null => {
    const match = typeof text === 'string' ? text.trim().replace(/,/g, '').match(COST) : null;
    if (!match) return null;
    const [, from, fromUnit, to, toUnit] = match;
    const rupees = (amount: string, unit?: string) => Math.round(Number(amount) * (unit ? PER_UNIT[unit.toLowerCase()]! : 1));
    if (!to) return rupees(from!, fromUnit);
    // "1-2 lakh" means 1 lakh to 2 lakh, but "50000-1 lakh" starts at 50,000
    const start = rupees(from!, fromUnit ?? (Number(from) < Number(to) ? toUnit : undefined));
    return Math.round((start + rupees(to, toUnit)) / 2);
};

/** The middle, lowest and highest readable cost and how many there are, or null when there are none. */
export const costSummary = (texts: unknown[]) => {
    const costs = texts.map(costRupees).filter((c) => c !== null).sort((a, b) => a - b);
    if (!costs.length) return null;
    const mid = costs.length / 2;
    return {
        median: Math.round((costs[Math.ceil(mid) - 1]! + costs[Math.floor(mid)]!) / 2),
        lowest: costs[0]!, highest: costs.at(-1)!, count: costs.length
    };
};
