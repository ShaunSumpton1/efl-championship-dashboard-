import { ArrowDownRight, ArrowRight } from 'lucide-react';
import type { Meta, Team } from '../types';
import type { SectionId } from '../navigation';
import { formatGd } from '../lib/format';
import { Crest } from './Crest';

interface HeroProps {
  teams: Team[];
  meta: Meta;
  onNavigate: (id: SectionId) => void;
  onOpenTeam: (id: string) => void;
}

export function Hero({ teams, meta, onNavigate, onOpenTeam }: HeroProps) {
  const [leader, second, third] = teams;
  const topThree = teams.slice(0, 3);
  const gap = leader.points - third.points;
  const gapText = gap === 1 ? 'one point' : `${gap} points`;
  const level = leader.points === second.points;
  const boardTag = meta.dataThrough.replace('Matchday', 'MD');
  const leadNote = level
    ? leader.gd === second.gd
      ? 'Level on points and goal difference'
      : `${leader.shortName} top on goal difference`
    : `${leader.shortName} lead by ${leader.points - second.points} ${
        leader.points - second.points === 1 ? 'point' : 'points'
      }`;

  return (
    <div className="hero">
      <div className="container hero__inner">
        <div className="hero__copy">
          <div className="hero__eyebrow">
            <span className="eyebrow-dot" aria-hidden="true" />
            {meta.competition} <span aria-hidden="true">·</span> {meta.season}
          </div>

          <h1 className="hero__title">
            <span>The race for the</span>
            <span className="hero__title-accent">Premier League.</span>
          </h1>

          <p className="hero__lead">
            {level
              ? `${leader.shortName} and ${second.shortName} are level on ${leader.points} points at the top. Only goal difference separates them — and ${third.name} are ${gapText} behind.`
              : `${leader.shortName} lead the Championship on ${leader.points} points, with ${third.name} ${gapText} behind.`}
          </p>

          <div className="hero__actions">
            <button type="button" className="btn btn--primary" onClick={() => onNavigate('table')}>
              View the table
              <ArrowDownRight size={17} aria-hidden="true" />
            </button>
            <button type="button" className="btn btn--ghost" onClick={() => onNavigate('matches')}>
              Fixtures &amp; results
              <ArrowRight size={16} aria-hidden="true" />
            </button>
          </div>

          <div className="hero__meta">
            <span>
              <strong>Matchday {meta.matchday}</strong> of {meta.totalMatchdays}
            </span>
            <span aria-hidden="true">·</span>
            <span>{meta.matchesPlayed} matches played</span>
          </div>
        </div>

        <div className="hero__board" aria-label="Title race">
          <div className="board">
            <span className="board__stamp" aria-hidden="true">
              MD {meta.matchday}
            </span>
            <div className="board__head">
              <span className="board__title">Title race</span>
              <span className="board__tag">After {boardTag}</span>
            </div>

            <div className="board__rows">
              {topThree.map((team, index) => (
                <button
                  key={team.id}
                  type="button"
                  className={`board-row${index === 0 ? ' is-leader' : ''}`}
                  onClick={() => onOpenTeam(team.id)}
                  aria-label={`Open ${team.name} season profile`}
                >
                  <span className="board-row__rank">{String(team.rank).padStart(2, '0')}</span>
                  <span className="board-row__crest">
                    <Crest team={team} size={32} />
                  </span>
                  <span className="board-row__team">
                    <strong>
                      <span className="board-row__full">{team.name}</span>
                      <span className="board-row__short">{team.shortName}</span>
                    </strong>
                    <small>
                      P {team.played} · GD {formatGd(team.gd)}
                    </small>
                  </span>
                  <span className="board-row__pts">
                    <strong>{team.points}</strong>
                    <small>pts</small>
                  </span>
                </button>
              ))}
            </div>

            <div className="board__foot">
              <span className="board__foot-dot" aria-hidden="true" />
              <span>{leadNote}</span>
              <span className="board__foot-more">{meta.dataThrough}</span>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
