import { HEALTH_MEASURES, scoringRows, type HealthMeasure } from '../../lib/portfolio/health-index';

function MeasureTable({ measure }: { measure: HealthMeasure }) {
  return (
    <table className="w-full self-start text-left text-[13px] text-ink-2">
      <caption className="pb-2 text-left font-semibold text-ink">
        {measure.label} · {Math.round(measure.weight * 100)}%
      </caption>
      <thead className="bg-sheet-muted text-xs text-ink-3">
        <tr>
          <th className="px-3 py-2 font-medium" scope="col">Value</th>
          <th className="px-3 py-2 text-right font-medium" scope="col">Score</th>
        </tr>
      </thead>
      <tbody className="num divide-y divide-rule-soft">
        {scoringRows(measure).map(({ range, score }) => (
          <tr key={range}>
            <td className="px-3 py-2">{range}</td>
            <td className="px-3 py-2 text-right">{score}</td>
          </tr>
        ))}
      </tbody>
    </table>
  );
}

export function HealthReference() {
  return (
    <details className="sheet px-5 py-4 sm:px-6">
      <summary className="cursor-pointer text-sm font-semibold text-ink">How the health index is scored</summary>
      <p className="mt-3 max-w-4xl text-[13px] text-ink-2">
        Multiply each score by its weight and add the results for a vehicle score out of 100.
        If a vehicle has no queue tickets, we skip waiting time and scale the remaining weights to total 100%.
        Each vehicle counts equally in the group average. Performance ranks vehicles against their peers separately.
      </p>
      <div className="mt-4 grid gap-5 sm:grid-cols-2 xl:grid-cols-4">
        {HEALTH_MEASURES.map(measure => <MeasureTable key={measure.key} measure={measure} />)}
      </div>
    </details>
  );
}
