/**
 * Wilson score lower bound (95%): the success rate the data supports, given how many cases there are.
 * Ranking by it keeps one lucky case ("100% of 1") below a well-supported "86% of 7".
 */
export const successLowerBound = (rate: number, n: number): number => {
    if (n === 0) return 0;
    const z = 1.96;
    return (rate + z * z / (2 * n) - z * Math.sqrt(rate * (1 - rate) / n + z * z / (4 * n * n))) / (1 + z * z / n);
};
