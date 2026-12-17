import { RefreshCw } from 'lucide-react';
import { NAV_ITEMS, type SectionId } from '../navigation';
import { formatFullUpdated, formatUpdatedClock } from '../lib/format';
import type { LiveStatus } from '../hooks/useLiveChampionship';

interface HeaderProps {
  active: SectionId;
  onNavigate: (id: SectionId) => void;
  status: LiveStatus;
  lastUpdatedAt: string | null;
  isRefreshing: boolean;
  onRefresh: () => void;
}

export function Header({
  active,
  onNavigate,
  status,
  lastUpdatedAt,
  isRefreshing,
  onRefresh
}: HeaderProps) {
  const clock = lastUpdatedAt ? formatUpdatedClock(lastUpdatedAt) : null;
  const full = lastUpdatedAt ? formatFullUpdated(lastUpdatedAt) : null;
  const busy = status === 'loading' || isRefreshing;

  let tooltip = 'Connecting to live data.';
  if (status === 'live' && full) {
    tooltip = `Live data from BBC Sport. Last updated ${full}. Click to refresh.`;
  } else if (status === 'error' && full) {
    tooltip = `Live update failed. Showing data last updated ${full}. Click to retry.`;
  } else if (status === 'error') {
    tooltip = 'Live data is unavailable. Showing the saved snapshot. Click to retry.';
  }

  return (
    <header className="site-header">
      <div className="container site-header__inner">
        <button
          type="button"
          className="brand"
          onClick={() => onNavigate('overview')}
          aria-label="Championship Dashboard, back to overview"
        >
          <span className="brand__mark" aria-hidden="true">
            C
          </span>
          <span className="brand__text">
            <strong>Championship</strong>
            <small>EFL · Season 2026/27</small>
          </span>
        </button>

        <nav className="main-nav" aria-label="Main navigation">
          {NAV_ITEMS.map((item) => {
            const isActive = active === item.id;
            return (
              <button
                key={item.id}
                type="button"
                className={`main-nav__btn${isActive ? ' is-active' : ''}`}
                aria-current={isActive ? 'location' : undefined}
                onClick={() => onNavigate(item.id)}
              >
                {item.label}
              </button>
            );
          })}
        </nav>

        <button
          type="button"
          className={`header-status header-status--${status}`}
          onClick={onRefresh}
          title={tooltip}
          aria-label="Refresh live data"
          aria-busy={busy}
        >
          <span className="status-dot" aria-hidden="true" />
          <span className="header-status__text" role="status" aria-live="polite">
            {status === 'live' && (
              <>
                <span className="header-status__live">Live · </span>
                Updated {clock && <strong>{clock}</strong>}
              </>
            )}
            {status === 'loading' && 'Connecting…'}
            {status === 'error' && 'Update failed'}
          </span>
          <RefreshCw
            size={13}
            aria-hidden="true"
            className={`header-status__refresh${busy ? ' is-spinning' : ''}`}
          />
        </button>
      </div>
    </header>
  );
}
