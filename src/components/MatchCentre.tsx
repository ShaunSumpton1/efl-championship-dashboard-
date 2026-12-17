import { useCallback, useState } from 'react';
import { ChevronDown, ChevronLeft, ChevronRight, Clock } from 'lucide-react';
import type { Fixture, LiveMatch, MatchResult, Team } from '../types';
import { formatDateHeading, formatMatchdayDates } from '../lib/format';
import { Crest } from './Crest';
import { LiveScores } from './LiveScores';
import { MatchDetailDialog, type SelectedMatch } from './MatchDetailDialog';

type View = 'fixtures' | 'results';

interface MatchCentreProps {
  fixtures: Fixture[];
  liveMatches: LiveMatch[];
  results: MatchResult[];
  teamsById: Record<string, Team>;
}

function groupByDate<T extends { date: string }>(items: T[], direction: 'asc' | 'desc') {
  const groups = new Map<string, T[]>();
  for (const item of items) {
    const existing = groups.get(item.date);
    if (existing) existing.push(item);
    else groups.set(item.date, [item]);
  }
  return [...groups.entries()].sort(([a], [b]) =>
    direction === 'asc' ? a.localeCompare(b) : b.localeCompare(a)
  );
}

function TeamSide({ team, side }: { team: Team; side: 'home' | 'away' }) {
  return (
    <span className={`match-team match-team--${side}`}>
      {side === 'home' && (
        <>
          <span className="match-team__full">{team.name}</span>
          <span className="match-team__short">{team.shortName}</span>
        </>
      )}
      <Crest team={team} size={25} />
      {side === 'away' && (
        <>
          <span className="match-team__full">{team.name}</span>
          <span className="match-team__short">{team.shortName}</span>
        </>
      )}
    </span>
  );
}

export function MatchCentre({ fixtures, liveMatches, results, teamsById }: MatchCentreProps) {
  const [view, setView] = useState<View>('fixtures');
  const [selectedMatchday, setSelectedMatchday] = useState<number | null>(null);
  const [selectedResultMatchday, setSelectedResultMatchday] = useState<number | null>(null);
  const [selectedMatch, setSelectedMatch] = useState<SelectedMatch | null>(null);
  const closeMatch = useCallback(() => setSelectedMatch(null), []);
  const selectedLive = selectedMatch?.kind === 'live' ? selectedMatch.match : null;
  const activeSelectedMatch = selectedLive
    ? (() => {
        const latestLive = liveMatches.find((match) => match.id === selectedLive.id);
        if (latestLive) return { kind: 'live', match: latestLive } as const;

        const finalResult = results.find(
          (result) =>
            result.id === selectedLive.id ||
            (selectedLive.topicId != null && result.topicId === selectedLive.topicId)
        );
        return finalResult ? ({ kind: 'result', match: finalResult } as const) : selectedMatch;
      })()
    : selectedMatch;

  const matchdayTabs = [...new Set(fixtures.map((fixture) => fixture.matchday))]
    .sort((a, b) => a - b)
    .map((value) => ({
      value,
      sub: formatMatchdayDates(
        fixtures.filter((fixture) => fixture.matchday === value).map((fixture) => fixture.date)
      )
    }));

  const activeMatchday =
    selectedMatchday !== null && matchdayTabs.some((tab) => tab.value === selectedMatchday)
      ? selectedMatchday
      : (matchdayTabs[0]?.value ?? null);

  const fixtureGroups =
    activeMatchday === null
      ? []
      : groupByDate(
          fixtures.filter((fixture) => fixture.matchday === activeMatchday),
          'asc'
        );

  const resultMatchdays = [...new Set(results.map((result) => result.matchday))]
    .sort((a, b) => b - a)
    .map((value) => ({
      value,
      sub: formatMatchdayDates(
        results.filter((result) => result.matchday === value).map((result) => result.date)
      )
    }));

  const latestResultMatchday = resultMatchdays[0]?.value ?? null;
  const activeResultMatchday =
    selectedResultMatchday !== null &&
    resultMatchdays.some((tab) => tab.value === selectedResultMatchday)
      ? selectedResultMatchday
      : latestResultMatchday;
  const activeResultIndex =
    activeResultMatchday === null
      ? -1
      : resultMatchdays.findIndex((tab) => tab.value === activeResultMatchday);
  const earlierResultMatchday =
    activeResultIndex >= 0 && activeResultIndex + 1 < resultMatchdays.length
      ? resultMatchdays[activeResultIndex + 1].value
      : null;
  const laterResultMatchday =
    activeResultIndex > 0 ? resultMatchdays[activeResultIndex - 1].value : null;
  const activeResults =
    activeResultMatchday === null
      ? []
      : results.filter((result) => result.matchday === activeResultMatchday);
  const resultGroups = groupByDate(
    [...activeResults].sort((a, b) => b.date.localeCompare(a.date)),
    'desc'
  );

  return (
    <>
      {liveMatches.length > 0 && (
        <LiveScores
          liveMatches={liveMatches}
          teamsById={teamsById}
          onSelectMatch={(match) => setSelectedMatch({ kind: 'live', match })}
        />
      )}

      <section className="card match-card" aria-labelledby="match-centre-title">
        <div className="card-head match-head">
          <div>
            <h3 id="match-centre-title">Match centre</h3>
            <p>
              {view === 'fixtures'
                ? matchdayTabs.length > 0
                  ? 'The next three matchdays · kick-off times in UK time'
                  : 'Upcoming fixtures · kick-off times in UK time'
                : activeResultMatchday !== null
                  ? `Matchday ${activeResultMatchday} · final scores`
                  : 'Final scores'}
            </p>
          </div>

          <div className="segmented" role="tablist" aria-label="Match centre view">
            <button
              type="button"
              role="tab"
              aria-selected={view === 'fixtures'}
              className={`segmented__btn${view === 'fixtures' ? ' is-active' : ''}`}
              onClick={() => setView('fixtures')}
            >
              Fixtures
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={view === 'results'}
              className={`segmented__btn${view === 'results' ? ' is-active' : ''}`}
              onClick={() => setView('results')}
            >
              Results
            </button>
          </div>
        </div>

        <div className="matchday-bar">
          {view === 'fixtures' ? (
            matchdayTabs.length > 0 ? (
              <>
                <div className="matchday-tabs" role="tablist" aria-label="Matchday">
                  {matchdayTabs.map((tab) => (
                    <button
                      key={tab.value}
                      type="button"
                      role="tab"
                      aria-selected={activeMatchday === tab.value}
                      className={`matchday-tab${activeMatchday === tab.value ? ' is-active' : ''}`}
                      onClick={() => setSelectedMatchday(tab.value)}
                    >
                      <span className="matchday-tab__label">
                        <span className="matchday-tab__long">Matchday </span>
                        <span className="matchday-tab__short">MD </span>
                        {tab.value}
                      </span>
                      <small>{tab.sub}</small>
                    </button>
                  ))}
                </div>
                <span className="matchday-bar__meta">
                  <Clock size={14} aria-hidden="true" /> UK time
                </span>
              </>
            ) : (
              <div className="results-tag">No fixtures scheduled yet</div>
            )
          ) : resultMatchdays.length > 0 ? (
            <>
              <div className="result-picker">
                <button
                  type="button"
                  className="result-step"
                  onClick={() =>
                    earlierResultMatchday !== null && setSelectedResultMatchday(earlierResultMatchday)
                  }
                  disabled={earlierResultMatchday === null}
                  aria-label="Show earlier matchday"
                >
                  <ChevronLeft size={16} aria-hidden="true" />
                </button>
                <label className="result-picker__field">
                  <span className="result-picker__select-wrap">
                    <select
                      value={activeResultMatchday ?? ''}
                      onChange={(event) => setSelectedResultMatchday(Number(event.target.value))}
                      aria-label="Choose a matchday to review results"
                    >
                      {resultMatchdays.map((tab) => (
                        <option key={tab.value} value={tab.value}>
                          Matchday {tab.value} · {tab.sub}
                        </option>
                      ))}
                    </select>
                    <ChevronDown size={14} aria-hidden="true" className="result-picker__chevron" />
                  </span>
                </label>
                <button
                  type="button"
                  className="result-step"
                  onClick={() =>
                    laterResultMatchday !== null && setSelectedResultMatchday(laterResultMatchday)
                  }
                  disabled={laterResultMatchday === null}
                  aria-label="Show later matchday"
                >
                  <ChevronRight size={16} aria-hidden="true" />
                </button>
              </div>
              <div className="results-tag">
                <span className="status-dot" aria-hidden="true" />
                {activeResultMatchday === latestResultMatchday
                  ? `Latest results · Matchday ${activeResultMatchday}`
                  : `Matchday ${activeResultMatchday} · ${activeResults.length} ${
                      activeResults.length === 1 ? 'match' : 'matches'
                    }`}
              </div>
            </>
          ) : (
            <div className="results-tag">
              <span className="status-dot" aria-hidden="true" />
              No results yet
            </div>
          )}
        </div>

        {view === 'fixtures' ? (
          <div className="match-groups" role="tabpanel" aria-label="Fixtures">
            {fixtureGroups.length === 0 ? (
              <div className="match-empty">No fixtures scheduled for this matchday.</div>
            ) : (
              fixtureGroups.map(([date, items]) => (
                <div className="match-group" key={date}>
                  <div className="match-group__date">
                    <span>{formatDateHeading(date)}</span>
                    <small>
                      {items.length} {items.length === 1 ? 'match' : 'matches'}
                    </small>
                  </div>
                  <div className="match-list">
                    {items.map((fixture) => {
                      const home = teamsById[fixture.homeId];
                      const away = teamsById[fixture.awayId];
                      return (
                        <button
                          type="button"
                          className="match-row"
                          key={fixture.id}
                          onClick={() => setSelectedMatch({ kind: 'fixture', match: fixture })}
                          aria-label={`Match preview: ${home.name} vs ${away.name}, ${fixture.shortDate}, ${fixture.time}`}
                        >
                          <span className="match-row__time">
                            <strong>{fixture.time}</strong>
                            <small>UK</small>
                          </span>
                          <TeamSide team={home} side="home" />
                          <span className="match-row__mid" aria-hidden="true">
                            v
                          </span>
                          <TeamSide team={away} side="away" />
                          <ChevronRight
                            size={15}
                            className="match-row__arrow"
                            aria-hidden="true"
                          />
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))
            )}
          </div>
        ) : (
          <div
            className="match-groups"
            role="tabpanel"
            aria-label={
              activeResultMatchday !== null
                ? `Results for Matchday ${activeResultMatchday}`
                : 'Results'
            }
          >
            {resultGroups.length === 0 ? (
              <div className="match-empty">No results yet.</div>
            ) : (
              resultGroups.map(([date, items]) => (
                <div className="match-group" key={date}>
                  <div className="match-group__date">
                    <span>{formatDateHeading(date)}</span>
                    <small>
                      {items.length} {items.length === 1 ? 'match' : 'matches'}
                    </small>
                  </div>
                  <div className="match-list">
                    {items.map((result) => {
                      const home = teamsById[result.homeId];
                      const away = teamsById[result.awayId];
                      return (
                        <button
                          type="button"
                          className="match-row match-row--result"
                          key={result.id}
                          onClick={() => setSelectedMatch({ kind: 'result', match: result })}
                          aria-label={`Match details: ${home.name} ${result.homeGoals}, ${away.name} ${result.awayGoals}`}
                        >
                          <span className="match-row__time">
                            <strong>FT</strong>
                          </span>
                          <TeamSide team={home} side="home" />
                          <span
                            className="match-row__score"
                            aria-hidden="true"
                          >
                            <span>{result.homeGoals}</span>
                            <i>–</i>
                            <span>{result.awayGoals}</span>
                          </span>
                          <TeamSide team={away} side="away" />
                          <ChevronRight
                            size={15}
                            className="match-row__arrow"
                            aria-hidden="true"
                          />
                        </button>
                      );
                    })}
                  </div>
                </div>
              ))
            )}
          </div>
        )}

        <div className="match-card__foot">
          <Clock size={13} aria-hidden="true" />
          {view === 'fixtures'
            ? 'Kick-off times are UK time and can change. Select a match for a preview.'
            : activeResultMatchday !== null
              ? `Final scores from Matchday ${activeResultMatchday}. Select a match for stats and attendance.`
              : 'Final scores will appear here after matches finish.'}
        </div>
      </section>

      {activeSelectedMatch && (
        <MatchDetailDialog
          selection={activeSelectedMatch}
          teamsById={teamsById}
          results={results}
          onClose={closeMatch}
        />
      )}
    </>
  );
}
