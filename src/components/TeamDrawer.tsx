import { useEffect, useRef } from 'react';
import { ArrowRight, MapPin, Trophy, X } from 'lucide-react';
import type { Deduction, Team } from '../types';
import {
  deductionHint,
  formatDateHeading,
  formatGd,
  ordinal,
  readableTextColor,
  statusLabel
} from '../lib/format';
import { Crest } from './Crest';
import { FormPills } from './FormPills';

interface TeamDrawerProps {
  team: Team;
  opponent: Team | null;
  season: string;
  deductions: Deduction[];
  onClose: () => void;
  onViewTable: () => void;
}

export function TeamDrawer({
  team,
  opponent,
  season,
  deductions,
  onClose,
  onViewTable
}: TeamDrawerProps) {
  const closeRef = useRef<HTMLButtonElement>(null);
  const heroText = readableTextColor(team.color);
  const isLightHero = heroText === '#0C1E16';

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

  const splits = (['home', 'away'] as const).map((key) => ({ key, stats: team[key] }));

  return (
    <div className="drawer-layer">
      <button
        type="button"
        className="drawer-backdrop"
        onClick={onClose}
        aria-label="Close team profile"
      />

      <aside
        className="drawer"
        role="dialog"
        aria-modal="true"
        aria-labelledby="team-drawer-title"
      >
        <div
          className={`drawer__hero${isLightHero ? ' is-light' : ''}`}
          style={{ backgroundColor: team.color, color: heroText }}
        >
          <button
            ref={closeRef}
            type="button"
            className="drawer__close"
            onClick={onClose}
            aria-label="Close team profile"
          >
            <X size={19} aria-hidden="true" />
          </button>

          <div className="drawer__crest">
            <Crest team={team} size={72} />
          </div>
          <div className="drawer__identity">
            <span className="drawer__eyebrow">EFL Championship · {season}</span>
            <h2 id="team-drawer-title">{team.name}</h2>
            <p>
              <MapPin size={13} aria-hidden="true" /> {team.venue}
            </p>
          </div>
        </div>

        <div className="drawer__body">
          <div className="drawer-summary">
            <div className="drawer-stat">
              <span>League position</span>
              <strong>{ordinal(team.rank)}</strong>
              <small>{statusLabel(team.status)}</small>
            </div>
            <div className="drawer-stat">
              <span>Points</span>
              <strong>{team.points}</strong>
              <small>{team.played} played</small>
            </div>
            <div className="drawer-stat">
              <span>Record</span>
              <strong>
                {team.won}–{team.drawn}–{team.lost}
              </strong>
              <small>W–D–L</small>
            </div>
            <div className="drawer-stat">
              <span>Goal difference</span>
              <strong>{formatGd(team.gd)}</strong>
              <small>
                {team.gf} for · {team.ga} against
              </small>
            </div>
          </div>

          <section className="drawer-block">
            <div className="drawer-block__head">
              <h3>Recent form</h3>
              <span>{team.formPoints} pts from last 6</span>
            </div>
            <div className="drawer-form">
              <FormPills form={team.form6} size="lg" />
            </div>
            <p className="drawer-hint">Oldest to newest</p>
          </section>

          <section className="drawer-block">
            <div className="drawer-block__head">
              <h3>Home &amp; away</h3>
              <span>Split records</span>
            </div>
            <div className="drawer-splits">
              {splits.map(({ key, stats }) => (
                <div className="drawer-split" key={key}>
                  <div className="drawer-split__top">
                    <span>{key === 'home' ? 'Home' : 'Away'}</span>
                    <strong>{ordinal(stats.rank)}</strong>
                  </div>
                  <div className="drawer-split__points">
                    <strong>{stats.points}</strong>
                    <span>pts</span>
                  </div>
                  <div className="drawer-split__meta">
                    <span>{stats.played} played</span>
                    <span>
                      {stats.won}W {stats.drawn}D {stats.lost}L
                    </span>
                  </div>
                  <div className="drawer-split__goals">
                    <span>{stats.gf} scored</span>
                    <span>{stats.ga} conceded</span>
                  </div>
                </div>
              ))}
            </div>
            <p className="drawer-hint">{deductionHint(deductions)}</p>
          </section>

          {team.nextFixture && opponent && (
            <section className="drawer-block">
              <div className="drawer-block__head">
                <h3>Next fixture</h3>
                <span>Matchday {team.nextFixture.matchday}</span>
              </div>
              <div className="drawer-next">
                <span className="drawer-next__crest">
                  <Crest team={opponent} size={38} />
                </span>
                <div className="drawer-next__text">
                  <strong>
                    {team.nextFixture.venue === 'home' ? 'vs' : 'at'} {opponent.name}
                  </strong>
                  <span>
                    {formatDateHeading(team.nextFixture.date)} · {team.nextFixture.time} UK
                  </span>
                  <small>
                    {team.nextFixture.venue === 'home' ? team.venue : opponent.venue}
                  </small>
                </div>
              </div>
            </section>
          )}

          {team.topScorer && (
            <section className="drawer-block drawer-scorer">
              <span className="drawer-scorer__icon" aria-hidden="true">
                <Trophy size={18} />
              </span>
              <div className="drawer-scorer__text">
                <small>Club top scorer</small>
                <strong>{team.topScorer.player}</strong>
              </div>
              <span className="drawer-scorer__value">
                <strong>{team.topScorer.goals}</strong>
                <small>goals</small>
              </span>
            </section>
          )}

          <div className="drawer-actions">
            <button type="button" className="btn btn--dark" onClick={onViewTable}>
              Back to the table
              <ArrowRight size={16} aria-hidden="true" />
            </button>
          </div>
        </div>
      </aside>
    </div>
  );
}
