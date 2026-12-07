import React from 'react';
import type { ScenarioChart, ScenarioVisual } from '../data/faceScenarioVisuals';

const percent = (value: number) => `${value}%`;

function ScenarioPriceChart({ chart, paired }: { chart: ScenarioChart; paired: boolean }) {
  const [floor, ceiling] = chart.range;
  const top = (price: number) => 100 * (ceiling - price) / (ceiling - floor);

  return (
    <div className="min-w-0 rounded-lg border border-[#E3D9CF] bg-[#FFFDF9] px-2 pb-1.5 pt-1.5">
      <p className={`text-base font-semibold leading-5 text-[#463D34] ${paired ? 'text-center' : 'flex flex-wrap items-center justify-between gap-x-2 gap-y-1'}`}>
        {chart.title}
        {chart.note && <span className={`text-sm font-medium leading-5 text-[#415B66] ${paired ? 'block' : 'rounded bg-[#EAF0F0] px-1.5'}`}>{chart.note}</span>}
      </p>
      <div
        role="img"
        aria-label={chart.description}
        className={`face-scenario-plot relative mx-1 mt-1 ${paired ? 'face-scenario-plot-paired' : ''}`}
      >
        {chart.bands?.map(({ start, end, tone }) => (
          <span
            key={start}
            className={`absolute inset-y-0 ${tone === 'rise' ? 'bg-[#F5E8E2]' : 'bg-[#E5EEED]'}`}
            style={{ left: percent(start * 100 / chart.candles.length), width: percent((end - start) * 100 / chart.candles.length) }}
          />
        ))}
        {[20, 42, 64, 86].map((position) => (
          <span key={position} className="absolute inset-x-0 border-t border-[#EEE4DA]" style={{ top: percent(position) }} />
        ))}
        {chart.guides?.map(({ value, dashed, label }) => (
          <span
            key={label}
            className={`absolute inset-x-0 border-t border-[#A69281] ${dashed ? 'border-dashed' : ''}`}
            style={{ top: percent(top(value)) }}
          />
        ))}
        {chart.candles.map(([open, high, low, close], index) => {
          const rising = close >= open;
          return (
            <span
              key={index}
              className="absolute inset-y-0"
              style={{ left: percent(index * 100 / chart.candles.length), width: percent(100 / chart.candles.length) }}
            >
              <span className={`absolute left-1/2 w-px ${rising ? 'bg-[#9C7268]' : 'bg-[#597681]'}`} style={{ top: percent(top(high)), height: percent(top(low) - top(high)) }} />
              <span
                className={`absolute left-1/2 min-h-px w-[56%] max-w-2.5 -translate-x-1/2 rounded-[1px] ${rising ? 'bg-[#C79F94]' : 'bg-[#78929B]'}`}
                style={{ top: percent(top(Math.max(open, close))), height: percent(top(Math.min(open, close)) - top(Math.max(open, close))) }}
              />
              {chart.markLast && index === chart.candles.length - 1 && (
                <span className="absolute left-1/2 size-2.5 -translate-x-1/2 -translate-y-1/2 rounded-full border border-[#595148]" style={{ top: percent(top(close)) }} />
              )}
            </span>
          );
        })}
      </div>
      {chart.guides && (
        <div className="mt-1 flex flex-wrap gap-x-3 gap-y-0.5 text-sm leading-5 text-[#62574E]">
          {chart.guides.map(({ label, dashed }) => (
            <span key={label} className="inline-flex items-center gap-1">
              <span aria-hidden="true" className={`w-3 border-t border-[#A69281] ${dashed ? 'border-dashed' : ''}`} />
              {label}
            </span>
          ))}
        </div>
      )}
    </div>
  );
}

export function FaceScenarioVisual({ visual }: { visual: ScenarioVisual }) {
  return (
    <figure className="face-scenario-visual rounded-xl border border-[#E0D5C9] bg-[#F6F0E9] p-2.5">
      <figcaption className="mb-1.5 text-base font-medium leading-5 text-[#67594D]">{visual.caption}</figcaption>
      <span id="assessment-scenario-summary" className="sr-only">{visual.summary}</span>
      {visual.type === 'charts' ? (
        <>
          <div className={`grid gap-1.5 ${visual.charts.length > 1 ? 'grid-cols-2' : 'grid-cols-1'}`}>
            {visual.charts.map((chart) => <ScenarioPriceChart key={chart.title} chart={chart} paired={visual.charts.length > 1} />)}
          </div>
          {visual.legend && (
            <div className="mt-1.5 flex flex-wrap justify-center gap-x-4 gap-y-1 text-sm leading-5 text-[#62574E]">
              {visual.legend.map(({ tone, label }) => (
                <span key={tone} className="inline-flex items-center gap-1">
                  <span aria-hidden="true" className={`h-2 w-3 rounded-sm border ${tone === 'rise' ? 'border-[#BA9588] bg-[#F5E8E2]' : 'border-[#89A0A4] bg-[#E5EEED]'}`} />
                  {label}
                </span>
              ))}
            </div>
          )}
        </>
      ) : (
        <ul className="grid grid-cols-5 gap-1" aria-label="五檔持股">
          {visual.holdings.map(({ name, status, tone }) => (
            <li
              key={name}
              className={`min-w-0 rounded-md border py-1.5 text-center ${tone === 'rise'
                ? 'border-[#DFBFB2] bg-[#F3E4DD] text-[#6C473E]'
                : tone === 'fall' ? 'border-[#C9D7D8] bg-[#E9F0F0] text-[#445F6C]'
                : 'border-[#E0D5C9] bg-[#FFFDF9] text-[#5B5249]'}`}
            >
              <span className="block text-base font-semibold leading-5">{name}</span>
              <span className="block text-sm leading-5">{status}</span>
            </li>
          ))}
        </ul>
      )}
    </figure>
  );
}
