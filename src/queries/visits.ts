/** Completed workshop work, excluding cancellations and CD recall jobs. Uses workorder alias w. */
export const ELIGIBLE_VISIT = `(
  w.worktype IN ('SERVICE','REPAIR')
  AND w.status <> 'CAN'
  AND ISNULL(w.gb_salestype, '') <> 'CD'
  AND w.actfinish >= @startDate
  AND w.actfinish < @endDate
)`;
