import { ExternalLink } from 'lucide-react';
import type { Meta } from '../types';
import type { LiveStatus } from '../hooks/useLiveChampionship';
import { formatFullUpdated } from '../lib/format';

interface FooterProps {
  meta: Meta;
  status: LiveStatus;
  lastUpdatedAt: string | null;
}

const SOURCE_HREFS: Record<string, string> = {
  'BBC Sport': 'https://www.bbc.co.uk/sport/football/championship',
  'Football Ground Guide': 'https://footballgroundguide.com/news/championship-attendances',
  Wikipedia: 'https://en.wikipedia.org/wiki/2026%E2%80%9327_EFL_Championship',
  LeaguesMap: 'https://leaguesmap.com/league/efl-championship/'
};

function sourceList(sources: string[]): string {
  if (sources.length === 0) return 'BBC Sport';
  if (sources.length === 1) return sources[0];
  return `${sources.slice(0, -1).join(', ')} and ${sources[sources.length - 1]}`;
}

export function Footer({ meta, status, lastUpdatedAt }: FooterProps) {
  const liveUpdated = lastUpdatedAt ? formatFullUpdated(lastUpdatedAt) : null;

  let dataNote: string;
  if (status === 'live' && liveUpdated) {
    dataNote = `Live data from ${sourceList(meta.sources)}. Last updated ${liveUpdated}.`;
  } else if (status === 'error' && liveUpdated) {
    dataNote = `Live updates are paused. Showing data last updated ${liveUpdated}.`;
  } else if (status === 'loading' && !liveUpdated) {
    dataNote = `Connecting to live data. Showing snapshot data from ${meta.updatedAt}.`;
  } else if (status === 'error') {
    dataNote = `Live data is unavailable. Showing snapshot data from ${meta.updatedAt}.`;
  } else if (liveUpdated) {
    dataNote = `Last updated ${liveUpdated}.`;
  } else {
    dataNote = `Data checked ${meta.updatedAt}.`;
  }

  return (
    <footer className="site-footer">
      <div className="container site-footer__inner">
        <div className="site-footer__brand">
          <span className="brand__mark brand__mark--footer" aria-hidden="true">
            C
          </span>
          <div>
            <strong>Championship Dashboard</strong>
            <p>EFL Championship · {meta.season} season</p>
          </div>
        </div>

        <div className="site-footer__info">
          <p>
            Unofficial fan dashboard. Not affiliated with the EFL. {dataNote} Kick-off times are UK
            time and can change.
          </p>
          <div className="site-footer__sources">
            <span>Sources:</span>
            {meta.sources.map((source) => {
              const href = SOURCE_HREFS[source];
              return href ? (
                <a key={source} href={href} target="_blank" rel="noreferrer">
                  {source}
                  <ExternalLink size={12} aria-hidden="true" />
                </a>
              ) : (
                <span key={source}>{source}</span>
              );
            })}
          </div>
        </div>
      </div>
    </footer>
  );
}
