/** Shows a cost as people typed it, with ₹ and Indian digit grouping: "50000-80000" becomes "₹50,000-80,000". */
export const formatCost = (cost) =>
    String(cost).replace(/^\d/, '₹$&').replace(/\d{4,}/g, (n) => Number(n).toLocaleString('en-IN'))
