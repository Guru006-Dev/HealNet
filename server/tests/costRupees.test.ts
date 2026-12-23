import { expect, it } from 'vitest';
import { costRupees, costSummary } from '../src/utils/costRupees.js';

it('reads the ways people write a cost in rupees', () => {
    for (const [text, rupees] of [
        ['25000', 25000], ['₹25,000', 25000], ['Rs. 1,50,000/-', 150000], ['25k', 25000], ['about 1.5 lakh', 150000],
        ['50000-80000', 65000], ['₹50,000 to ₹80,000', 65000], ['1-2 lakhs', 150000], ['50000-1 lakh', 75000], ['0', 0],
    ] as const) expect(costRupees(text), text).toBe(rupees);
});

it('returns null rather than guess', () => {
    for (const text of ['medium', '', undefined, null, '$500', '2 visits', '500 per day', '1.2.3']) expect(costRupees(text), String(text)).toBeNull();
});

it('summarises costs by the middle one, so one extreme bill does not skew it', () => {
    expect(costSummary(['20000', '30000', '900000', 'medium', undefined])).toEqual({ median: 30000, lowest: 20000, highest: 900000, count: 3 });
    expect(costSummary(['20000', '30000'])).toMatchObject({ median: 25000, count: 2 });
    expect(costSummary(['medium'])).toBeNull();
});
