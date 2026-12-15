/** Escapes typed text so it is searched for as written: "(" can't crash a query and ".*" can't match everything. */
export const escapeRegex = (text: unknown): string => String(text).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Case-insensitive "contains" match for typed text, for a Mongo query. */
export const textMatch = (text: unknown) => ({ $regex: escapeRegex(text), $options: 'i' });
