import { expect, it } from 'vitest'
import { formatCost } from './formatCost'

it('formats numbers and leaves words alone', () => {
    expect(['25000', '150000', '50000-80000', '1.5 lakh', '₹25,000', 'medium', 500].map(formatCost))
        .toEqual(['₹25,000', '₹1,50,000', '₹50,000-80,000', '₹1.5 lakh', '₹25,000', 'medium', '₹500'])
})
