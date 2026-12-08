/**
 * SQL predicate for a confirmed comeback job on workorder alias `w`.
 *
 * The CBJ work type was retired in Oct 2025. Comebacks are now raised as
 * ordinary REPAIR/SERVICE work orders: Maximo flags likely ones
 * (gb_iscbjprompt) and the workshop confirms or rejects them
 * (gb_cbjisconfirmed). Most flagged jobs are rejected (invalid fault, wear and
 * tear), so only confirmed ones count.
 */
export const CONFIRMED_COMEBACK = `(w.gb_cbjisconfirmed = 1 AND w.status <> 'CAN')`;
