import React from 'react';
import { BarChart3 } from 'lucide-react';

interface TopDomainsChartProps {
  domains: Array<[string, number]>;
  isLoading: boolean;
}

export const TopDomainsChart: React.FC<TopDomainsChartProps> = ({ domains, isLoading }) => {
  const maxCount = domains.reduce((max, [, count]) => Math.max(max, count), 0);
  const yMax = maxCount <= 4 ? Math.max(maxCount, 1) : Math.ceil(maxCount / 2) * 2;
  const totalDomainCount = domains.reduce((sum, [, count]) => sum + count, 0);
  const yTicks = [yMax, Math.round(yMax / 2), 0];

  return (
    <div className="bg-zinc-900/40 border border-zinc-800 rounded-xl p-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
        <div className="flex items-center space-x-2">
          <BarChart3 className="w-4 h-4 text-zinc-400" />
          <h3 className="text-sm font-semibold text-zinc-200">Top Student Domains</h3>
        </div>
        {!isLoading && domains.length > 0 && (
          <span className="text-[11px] font-mono text-zinc-400">
            {totalDomainCount} student enquiries across {domains.length} domains
          </span>
        )}
      </div>

      {isLoading ? (
        <div className="h-52 flex items-end justify-around gap-4 px-6 pt-6 pb-2 bg-zinc-950/40 border border-zinc-800/60 rounded-xl">
          {[75, 58, 45, 42, 30, 18].map((height, idx) => (
            <div key={idx} className="flex-1 flex flex-col items-center gap-2 h-full justify-end">
              <div
                className="w-full max-w-14 bg-zinc-800/60 animate-pulse rounded-t-lg"
                style={{ height: `${height}%` }}
              />
              <div className="h-3 w-16 bg-zinc-800/60 animate-pulse rounded" />
            </div>
          ))}
        </div>
      ) : domains.length === 0 ? (
        <div className="text-xs text-zinc-500 py-8 text-center bg-zinc-950/40 border border-zinc-800/60 rounded-xl">
          No domain submissions recorded yet.
        </div>
      ) : (
        <div className="overflow-x-auto">
          <div className="min-w-[520px] pt-4 pb-1">
            <div className="flex">
              {/* Y-Axis Labels */}
              <div className="w-8 pr-2 flex flex-col justify-between h-44 text-right select-none">
                {yTicks.map((tick, idx) => (
                  <span key={idx} className="text-[10px] font-mono text-zinc-500 leading-none">
                    {tick}
                  </span>
                ))}
              </div>

              {/* Plot Area */}
              <div className="flex-1 relative h-44 border-b border-l border-zinc-800">
                {/* Horizontal Gridlines */}
                <div className="absolute inset-0 flex flex-col justify-between pointer-events-none">
                  <div className="border-t border-dashed border-zinc-800/70 w-full" />
                  <div className="border-t border-dashed border-zinc-800/70 w-full" />
                  <div className="w-full" />
                </div>

                {/* Bars */}
                <div className="relative z-10 h-full flex items-end justify-around gap-3 sm:gap-5 px-3 sm:px-6">
                  {domains.map(([domain, count]) => {
                    const heightPct = Math.max((count / yMax) * 100, 3);
                    const sharePct =
                      totalDomainCount > 0 ? Math.round((count / totalDomainCount) * 100) : 0;

                    return (
                      <div
                        key={domain}
                        className="flex-1 h-full flex flex-col items-center justify-end group"
                        title={`${domain}: ${count} (${sharePct}%)`}
                      >
                        <span className="text-[11px] font-mono font-semibold text-zinc-200 mb-1.5 group-hover:text-white transition-colors">
                          {count}
                        </span>
                        <div
                          className="w-full max-w-14 rounded-t-lg bg-gradient-to-t from-zinc-800/60 via-zinc-500/65 to-zinc-200/85 border border-b-0 border-zinc-400/35 group-hover:from-zinc-700/80 group-hover:via-zinc-400/80 group-hover:to-zinc-100 transition-all duration-300 shadow-sm"
                          style={{ height: `${heightPct}%` }}
                        />
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

            {/* X-Axis Labels */}
            <div className="flex mt-2.5">
              <div className="w-8 pr-2 flex-shrink-0" />
              <div className="flex-1 flex items-start justify-around gap-3 sm:gap-5 px-3 sm:px-6">
                {domains.map(([domain, count]) => {
                  const sharePct =
                    totalDomainCount > 0 ? Math.round((count / totalDomainCount) * 100) : 0;
                  return (
                    <div key={domain} className="flex-1 text-center min-w-0">
                      <div
                        className="text-[11px] font-medium text-zinc-300 truncate"
                        title={domain}
                      >
                        {domain}
                      </div>
                      <div className="text-[10px] font-mono text-zinc-500">{sharePct}%</div>
                    </div>
                  );
                })}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
