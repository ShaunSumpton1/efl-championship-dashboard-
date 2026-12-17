import { useEffect, useRef, useState } from 'react';
import { CalendarDays, Clock, Loader2, MapPin, RefreshCw, Users, X } from 'lucide-react';
import type { Fixture, LiveMatch, MatchDetails, MatchResult, MatchStatLine, Team } from '../types';
import { formatDateHeading } from '../lib/format';
import { buildMatchPreview } from '../lib/matchPreview';
import { Crest } from './Crest';
import { FormPills } from './FormPills';

export type SelectedMatch =
  | { kind: 'fixture'; match: Fixture }
  | { kind: 'result'; match: MatchResult }
  | { kind: 'live'; match: LiveMatch };

interface MatchDetailDialogProps {
  selection: SelectedMatch;
  teamsById: Record<string, Team>;
  results: MatchResult[];
  onClose: () => void;
}

function formatStatValue(stat: MatchStatLine, value: number): string {
  const decimals = stat.decimals ?? 0;
  const rounded = decimals > 0 ? value.toFixed(decimals) : Math.round(value).toString();
  return `${rounded}${stat.suffix ?? ''}`;
}

const LIVE_DETAIL_RETRY_MS = 3000;

function isLiveMatchStatus(status: string | null): boolean {
  const value = String(status ?? '').trim().toLowerCase();
  if (!value) return false;
  if (/post|full|final|ended|result|abandon|cancel|postpon/.test(value)) return false;
  return /mid|live|progress|half|extra|penalt/.test(value);
}

function formatMeetingDate(dateStr: string): string {
  return new Intl.DateTimeFormat('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC'
  })
    .format(new Date(`${dateStr}T12:00:00Z`))
    .replace('Sept', 'Sep');
}

export function MatchDetailDialog({
  selection,
  teamsById,
  results,
  onClose
}: MatchDetailDialogProps) {
  const isFixture = selection.kind === 'fixture';
  const isResult = selection.kind === 'result';
  const isLive = selection.kind === 'live';
  const match = selection.match;
  const fixture = isFixture ? selection.match : null;
  const result = isResult ? selection.match : null;
  const live = isLive ? selection.match : null;
  const scoreMatch = result ?? live;
  const topicId = isResult || isLive ? (match.topicId ?? null) : null;
  const liveSignature = live ? `${live.homeGoals}-${live.awayGoals}-${live.minute}` : '';
  const home = teamsById[match.homeId];
  const away = teamsById[match.awayId];
  const preview = fixture ? buildMatchPreview(home, away, Object.values(teamsById), results) : null;

  const closeRef = useRef<HTMLButtonElement>(null);
  const [details, setDetails] = useState<MatchDetails | null>(null);
  const [loading, setLoading] = useState(false);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    const previousFocus = document.activeElement instanceof HTMLElement ? document.activeElement : null;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    closeRef.current?.focus();

    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      document.body.style.overflow = previousOverflow;
      window.removeEventListener('keydown', handleKeyDown);
      previousFocus?.focus?.();
    };
  }, [onClose]);

  useEffect(() => {
    if (isFixture || !topicId) {
      setDetails(null);
      setLoading(false);
      setFailed(false);
      return;
    }

    const controller = new AbortController();
    let active = true;
    let retryTimer: number | null = null;
    setDetails((previous) =>
      isLive && previous && previous.topicId === topicId ? previous : null
    );
    setFailed(false);
    setLoading(true);

    fetch(
      `/api/championship/match/${encodeURIComponent(topicId)}${isResult ? '?fresh=1' : ''}`,
      {
        cache: 'no-store',
        signal: controller.signal
      }
    )
      .then((response) => {
        if (!response.ok) throw new Error(`Match details request failed (${response.status})`);
        return response.json() as Promise<MatchDetails>;
      })
      .then((payload) => {
        if (!active) return;
        if (isResult && isLiveMatchStatus(payload.status)) {
          retryTimer = window.setTimeout(() => {
            if (active) setAttempt((value) => value + 1);
          }, LIVE_DETAIL_RETRY_MS);
          return;
        }
        setDetails(payload);
        setLoading(false);
      })
      .catch((error: unknown) => {
        if (!active) return;
        if (error instanceof DOMException && error.name === 'AbortError') return;
        setFailed(true);
        setLoading(false);
      });

    return () => {
      active = false;
      if (retryTimer !== null) window.clearTimeout(retryTimer);
      controller.abort();
    };
  }, [attempt, isFixture, isLive, isResult, liveSignature, topicId]);

  const attendance = details?.attendance ?? null;
  const halfTime = details?.halfTime ?? null;
  const goals = details?.goals ?? { home: [], away: [] };
  const stats = details?.stats ?? [];
  const hasGoals = goals.home.length > 0 || goals.away.length > 0;
  const venue = details?.venue ?? fixture?.venue ?? home.venue;
  const attendanceText =
    loading && !details
      ? 'Loading…'
      : attendance !== null
        ? attendance.toLocaleString('en-GB')
        : failed
          ? 'Unavailable'
          : isLive
            ? 'Not recorded yet'
            : 'Not available';

  return (
    <div className="match-modal-layer">
      <button
        type="button"
        className="match-modal-backdrop"
        onClick={onClose}
        aria-label="Close match details"
      />

      <section
        className="match-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="match-modal-title"
      >
        <h2 id="match-modal-title" className="sr-only">
          {home.name} vs {away.name}{' '}
          {isLive ? 'live match details' : isResult ? 'match details' : 'match preview'}
        </h2>

        <div className="match-modal__top">
          <span className={`match-modal__eyebrow${isLive ? ' match-modal__eyebrow--live' : ''}`}>
            {isLive && <span className="live-pulse" aria-hidden="true" />}
            Matchday {match.matchday} ·{' '}
            {live ? `Live · ${live.minute}` : isResult ? 'Full time' : 'Match preview'}
          </span>
          <button
            ref={closeRef}
            type="button"
            className="match-modal__close"
            onClick={onClose}
            aria-label="Close match details"
          >
            <X size={19} aria-hidden="true" />
          </button>

          <div className="match-modal__scoreboard">
            <div className="match-modal__team">
              <span className="match-modal__crest">
                <Crest team={home} size={54} />
              </span>
              <strong>{home.name}</strong>
            </div>

            {scoreMatch ? (
              <div
                className={`match-modal__score${isLive ? ' match-modal__score--live' : ''}`}
                aria-label={`${home.name} ${scoreMatch.homeGoals}, ${away.name} ${scoreMatch.awayGoals}${
                  live ? `, ${live.minute}` : ''
                }`}
              >
                <span>{scoreMatch.homeGoals}</span>
                <i aria-hidden="true">–</i>
                <span>{scoreMatch.awayGoals}</span>
              </div>
            ) : (
              <div className="match-modal__score match-modal__score--fixture" aria-hidden="true">
                vs
              </div>
            )}

            <div className="match-modal__team">
              <span className="match-modal__crest">
                <Crest team={away} size={54} />
              </span>
              <strong>{away.name}</strong>
            </div>
          </div>

          <div className="match-modal__meta">
            <span>
              <CalendarDays size={13} aria-hidden="true" /> {formatDateHeading(match.date)}
            </span>
            {fixture && (
              <span>
                <Clock size={13} aria-hidden="true" /> {fixture.time} UK
              </span>
            )}
            <span>
              <MapPin size={13} aria-hidden="true" /> {venue}
            </span>
          </div>
        </div>

        <div className="match-modal__body">
          {fixture ? (
            preview ? (
              <>
                <section
                  className="match-modal__block match-preview"
                  aria-labelledby="match-preview-title"
                >
                  <div className="match-preview__head">
                    <div>
                      <h3 className="match-modal__block-title" id="match-preview-title">
                        Match preview
                      </h3>
                      <p className="match-preview__note">
                        Win chance and goals projected from this season&rsquo;s league form.
                      </p>
                    </div>
                    <span className="match-preview__badge">Projected</span>
                  </div>

                  <div className="match-preview__win">
                    <div
                      className="match-preview__win-bar"
                      role="img"
                      aria-label={`Win chance: ${home.shortName} ${preview.homeWin} percent, draw ${preview.draw} percent, ${away.shortName} ${preview.awayWin} percent`}
                    >
                      <i
                        className="match-preview__win-home"
                        style={{ width: `${preview.homeWin}%` }}
                      />
                      <i
                        className="match-preview__win-draw"
                        style={{ width: `${preview.draw}%` }}
                      />
                      <i
                        className="match-preview__win-away"
                        style={{ width: `${preview.awayWin}%` }}
                      />
                    </div>
                    <div className="match-preview__win-legend">
                      <div className="match-preview__win-opt">
                        <span className="match-preview__win-team" title={home.name}>
                          <i
                            className="match-preview__key match-preview__key--home"
                            aria-hidden="true"
                          />
                          <span>{home.shortName}</span>
                        </span>
                        <strong>{preview.homeWin}%</strong>
                        <small>Home win</small>
                      </div>
                      <div className="match-preview__win-opt match-preview__win-opt--draw">
                        <span className="match-preview__win-team">
                          <i
                            className="match-preview__key match-preview__key--draw"
                            aria-hidden="true"
                          />
                          <span>Draw</span>
                        </span>
                        <strong>{preview.draw}%</strong>
                        <small>After 90 mins</small>
                      </div>
                      <div className="match-preview__win-opt match-preview__win-opt--away">
                        <span className="match-preview__win-team" title={away.name}>
                          <span>{away.shortName}</span>
                          <i
                            className="match-preview__key match-preview__key--away"
                            aria-hidden="true"
                          />
                        </span>
                        <strong>{preview.awayWin}%</strong>
                        <small>Away win</small>
                      </div>
                    </div>
                  </div>

                  <div className="match-preview__metrics">
                    <div className="match-preview__metric">
                      <small>Home expected goals</small>
                      <strong>{preview.homeXg.toFixed(2)}</strong>
                      <span>{home.shortName}</span>
                    </div>
                    <div className="match-preview__metric">
                      <small>Away expected goals</small>
                      <strong>{preview.awayXg.toFixed(2)}</strong>
                      <span>{away.shortName}</span>
                    </div>
                    <div className="match-preview__metric">
                      <small>Most likely score</small>
                      <strong>
                        {preview.likelyScore.home}–{preview.likelyScore.away}
                      </strong>
                      <span>{preview.likelyScore.probability}% chance</span>
                    </div>
                    <div className="match-preview__metric">
                      <small>Both teams to score</small>
                      <strong>{preview.bothTeamsToScore}%</strong>
                      <span>Yes</span>
                    </div>
                    <div className="match-preview__metric">
                      <small>Over 2.5 goals</small>
                      <strong>{preview.over25}%</strong>
                      <span>Total goals</span>
                    </div>
                    <div className="match-preview__metric">
                      <small>Clean sheet chance</small>
                      <strong>
                        {preview.homeCleanSheet}% / {preview.awayCleanSheet}%
                      </strong>
                      <span>
                        {home.abbr} / {away.abbr}
                      </span>
                    </div>
                  </div>

                  <div className="match-preview__records">
                    <div className="match-preview__record">
                      <div className="match-preview__record-head">
                        <Crest team={home} size={22} />
                        <span>
                          <strong>{home.shortName}</strong>
                          <small>Home record</small>
                        </span>
                      </div>
                      <p>
                        <strong>
                          {preview.homeRecord.won}W {preview.homeRecord.drawn}D{' '}
                          {preview.homeRecord.lost}L
                        </strong>{' '}
                        · {preview.homeRecord.gfPerGame.toFixed(2)} scored,{' '}
                        {preview.homeRecord.gaPerGame.toFixed(2)} conceded per game
                      </p>
                      <div className="match-preview__form">
                        <span>Last 6</span>
                        <FormPills form={home.form6} size="sm" />
                      </div>
                    </div>
                    <div className="match-preview__record">
                      <div className="match-preview__record-head">
                        <Crest team={away} size={22} />
                        <span>
                          <strong>{away.shortName}</strong>
                          <small>Away record</small>
                        </span>
                      </div>
                      <p>
                        <strong>
                          {preview.awayRecord.won}W {preview.awayRecord.drawn}D{' '}
                          {preview.awayRecord.lost}L
                        </strong>{' '}
                        · {preview.awayRecord.gfPerGame.toFixed(2)} scored,{' '}
                        {preview.awayRecord.gaPerGame.toFixed(2)} conceded per game
                      </p>
                      <div className="match-preview__form">
                        <span>Last 6</span>
                        <FormPills form={away.form6} size="sm" />
                      </div>
                    </div>
                  </div>

                  <div className="match-preview__h2h">
                    <div className="match-preview__h2h-head">
                      <div>
                        <h4>Head to head</h4>
                        <p>League meetings since {preview.h2h.fromSeason}</p>
                      </div>
                      {preview.h2h.played > 0 && (
                        <span className="match-preview__h2h-count">
                          {preview.h2h.played} played
                        </span>
                      )}
                    </div>

                    {preview.h2h.played > 0 ? (
                      <>
                        <div
                          className="match-preview__h2h-bar"
                          role="img"
                          aria-label={`Head to head: ${home.name} ${preview.h2h.homeWins} wins, ${preview.h2h.draws} draws, ${away.name} ${preview.h2h.awayWins} wins in ${preview.h2h.played} league meetings`}
                        >
                          {preview.h2h.homeWins > 0 && (
                            <i
                              className="match-preview__h2h-bar-home"
                              style={{
                                width: `${(preview.h2h.homeWins / preview.h2h.played) * 100}%`
                              }}
                            />
                          )}
                          {preview.h2h.draws > 0 && (
                            <i
                              className="match-preview__h2h-bar-draw"
                              style={{
                                width: `${(preview.h2h.draws / preview.h2h.played) * 100}%`
                              }}
                            />
                          )}
                          {preview.h2h.awayWins > 0 && (
                            <i
                              className="match-preview__h2h-bar-away"
                              style={{
                                width: `${(preview.h2h.awayWins / preview.h2h.played) * 100}%`
                              }}
                            />
                          )}
                        </div>

                        <div className="match-preview__h2h-record">
                          <div className="match-preview__h2h-stat">
                            <strong>{preview.h2h.homeWins}</strong>
                            <span>{home.shortName} wins</span>
                          </div>
                          <div className="match-preview__h2h-stat match-preview__h2h-stat--draw">
                            <strong>{preview.h2h.draws}</strong>
                            <span>Draws</span>
                          </div>
                          <div className="match-preview__h2h-stat match-preview__h2h-stat--away">
                            <strong>{preview.h2h.awayWins}</strong>
                            <span>{away.shortName} wins</span>
                          </div>
                        </div>

                        <div className="match-preview__h2h-goals">
                          <span>Goals</span>
                          <strong>
                            {home.shortName} {preview.h2h.homeGoals} – {preview.h2h.awayGoals}{' '}
                            {away.shortName}
                          </strong>
                        </div>

                        {preview.h2h.recent.length > 0 && (
                          <ul className="match-preview__h2h-list" aria-label="Recent league meetings">
                            {preview.h2h.recent.map((meeting, index) => (
                              <li
                                key={`${meeting.date}-${meeting.homeId}-${meeting.awayId}-${index}`}
                              >
                                <span className="match-preview__h2h-date">
                                  {formatMeetingDate(meeting.date)}
                                </span>
                                <span className="match-preview__h2h-result">
                                  <span>
                                    {teamsById[meeting.homeId]?.shortName ?? meeting.homeId}
                                  </span>
                                  <strong>
                                    {meeting.homeGoals}–{meeting.awayGoals}
                                  </strong>
                                  <span>
                                    {teamsById[meeting.awayId]?.shortName ?? meeting.awayId}
                                  </span>
                                </span>
                              </li>
                            ))}
                          </ul>
                        )}
                      </>
                    ) : (
                      <p className="match-preview__h2h-empty">
                        No league meetings since {preview.h2h.fromSeason}.
                      </p>
                    )}
                  </div>
                </section>
                <p className="match-modal__source">
                  Projected from this season&rsquo;s league results, not a guarantee. Head-to-head
                  from Football Data and BBC Sport. Match stats and attendance will appear after
                  full time.
                </p>
              </>
            ) : (
              <div className="match-modal__state">
                <strong>This match has not been played yet.</strong>
                <span>Match stats and attendance will appear here after full time.</span>
              </div>
            )
          ) : (
            <>
              <div className="match-modal__facts">
                <div className="match-fact match-fact--attendance">
                  <span className="match-fact__icon" aria-hidden="true">
                    <Users size={17} />
                  </span>
                  <span className="match-fact__text">
                    <small>Attendance</small>
                    <strong>{attendanceText}</strong>
                  </span>
                </div>
                <div className="match-fact">
                  <span className="match-fact__icon" aria-hidden="true">
                    <Clock size={17} />
                  </span>
                  <span className="match-fact__text">
                    <small>Half time</small>
                    <strong>
                      {halfTime
                        ? `${halfTime.home}–${halfTime.away}`
                        : loading && !details
                          ? 'Loading…'
                          : '—'}
                    </strong>
                  </span>
                </div>
                <div className="match-fact">
                  <span className="match-fact__icon" aria-hidden="true">
                    <CalendarDays size={17} />
                  </span>
                  <span className="match-fact__text">
                    <small>Matchday</small>
                    <strong>{match.matchday}</strong>
                  </span>
                </div>
              </div>

              {loading && !details ? (
                <div className="match-modal__state match-modal__state--loading">
                  <Loader2 size={18} className="match-modal__spinner" aria-hidden="true" />
                  {isLive ? 'Loading live goals and stats…' : 'Loading match stats and attendance…'}
                </div>
              ) : null}

              {failed ? (
                <div className="match-modal__state">
                  <strong>
                    {isLive
                      ? 'Could not load the live match details.'
                      : 'Could not load the match stats.'}
                  </strong>
                  <span>Please try again.</span>
                  <button
                    type="button"
                    className="match-modal__retry"
                    onClick={() => setAttempt((value) => value + 1)}
                  >
                    <RefreshCw size={14} aria-hidden="true" /> Try again
                  </button>
                </div>
              ) : null}

              {!loading && !failed && !details && !topicId ? (
                <div className="match-modal__state">
                  <strong>
                    {isLive
                      ? 'Live match details are not available right now.'
                      : 'Match stats are not available right now.'}
                  </strong>
                  <span>
                    {isLive
                      ? 'BBC Sport did not provide details for this match.'
                      : 'Live match details could not be loaded.'}
                  </span>
                </div>
              ) : null}

              {details && (hasGoals || isLive) ? (
                <section className="match-modal__block">
                  <h3 className="match-modal__block-title">Goals</h3>
                  {hasGoals ? (
                    <div className="match-goals">
                      <div className="match-goals__side match-goals__side--home">
                        <span className="match-goals__team">{home.shortName}</span>
                        {goals.home.map((goal, index) => (
                          <div className="match-goal" key={`${goal.player}-${goal.time}-${index}`}>
                            <strong>{goal.player}</strong>
                            <small>
                              {goal.time}
                              {goal.type && goal.type !== 'Goal' ? ` · ${goal.type}` : ''}
                            </small>
                          </div>
                        ))}
                      </div>
                      <div className="match-goals__side match-goals__side--away">
                        <span className="match-goals__team">{away.shortName}</span>
                        {goals.away.map((goal, index) => (
                          <div className="match-goal" key={`${goal.player}-${goal.time}-${index}`}>
                            <strong>{goal.player}</strong>
                            <small>
                              {goal.time}
                              {goal.type && goal.type !== 'Goal' ? ` · ${goal.type}` : ''}
                            </small>
                          </div>
                        ))}
                      </div>
                    </div>
                  ) : (
                    <p className="match-modal__empty">No goals yet.</p>
                  )}
                </section>
              ) : null}

              {details && stats.length > 0 ? (
                <section className="match-modal__block">
                  <h3 className="match-modal__block-title">Match stats</h3>
                  <div className="match-stats-list">
                    {stats.map((stat) => {
                      const total = stat.home + stat.away;
                      const homeShare = total > 0 ? (stat.home / total) * 100 : 50;
                      return (
                        <div className="match-stat" key={stat.key}>
                          <div className="match-stat__top">
                            <strong>{formatStatValue(stat, stat.home)}</strong>
                            <span>{stat.label}</span>
                            <strong>{formatStatValue(stat, stat.away)}</strong>
                          </div>
                          <div className="match-stat__bar" aria-hidden="true">
                            <i
                              className="match-stat__bar-home"
                              style={{ width: `${homeShare}%` }}
                            />
                            <i
                              className="match-stat__bar-away"
                              style={{ width: `${100 - homeShare}%` }}
                            />
                          </div>
                        </div>
                      );
                    })}
                  </div>
                </section>
              ) : null}

              {details && stats.length === 0 ? (
                <div className="match-modal__state">
                  <strong>
                    {isLive
                      ? 'Match stats are not available yet.'
                      : 'Match stats are not available for this match.'}
                  </strong>
                  <span>
                    {isLive
                      ? 'Stats will appear here as the match goes on.'
                      : 'Attendance and goal times are shown above where available.'}
                  </span>
                </div>
              ) : null}

              {!failed ? (
                <p className="match-modal__source">
                  {isLive
                    ? 'Live goals and stats from BBC Sport.'
                    : 'Match stats and attendance from BBC Sport.'}
                </p>
              ) : null}
            </>
          )}
        </div>
      </section>
    </div>
  );
}
