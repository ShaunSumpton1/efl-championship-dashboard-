import { useState } from 'react';
import {
  Award,
  BarChart3,
  ChevronDown,
  ChevronUp,
  Shield,
  Target,
  TrendingUp,
  Trophy
} from 'lucide-react';
import type { Meta, Team, TopScorer } from '../types';
import { formatUpdatedClock, shortUpdatedLabel } from '../lib/format';
import { Crest } from './Crest';

interface StatsSectionProps {
  teams: Team[];
  topScorers: TopScorer[];
  meta: Meta;
  teamsById: Record<string, Team>;
  onOpenTeam: (id: string) => void;
}

export function StatsSection({
  teams,
  topScorers,
  meta,
  teamsById,
  onOpenTeam
}: StatsSectionProps) {
  const [expanded, setExpanded] = useState(false);
  const visibleScorers = expanded ? topScorers : topScorers.slice(0, 8);
  const maxGoals = Math.max(1, ...topScorers.map((scorer) => scorer.goals));
  const updatedLabel = meta.lastUpdatedAt
    ? `Updated ${formatUpdatedClock(meta.lastUpdatedAt)}`
    : `Updated ${shortUpdatedLabel(meta.updatedAt)}`;

  const attackTeam = teamsById[meta.bestAttack.teamId];
  const defenceTeam = teamsById[meta.bestDefence.teamId];
  const cleanSheetTeam = teamsById[meta.mostCleanSheets.teamId];
  const formTeam = [...teams].sort(
    (a, b) => b.formPoints - a.formPoints || b.gd - a.gd || a.rank - b.rank
  )[0];

  const leaders = [
    {
      label: 'Best attack',
      team: attackTeam,
      value: meta.bestAttack.value,
      unit: 'goals',
      tone: 'amber',
      icon: <Target size={18} />
    },
    {
      label: 'Best defence',
      team: defenceTeam,
      value: meta.bestDefence.value,
      unit: 'conceded',
      tone: 'green',
      icon: <Shield size={18} />
    },
    {
      label: 'Most clean sheets',
      team: cleanSheetTeam,
      value: meta.mostCleanSheets.value,
      unit: 'clean sheets',
      tone: 'blue',
      icon: <Award size={18} />
    },
    {
      label: 'Best form',
      team: formTeam,
      value: formTeam.formPoints,
      unit: 'pts in last 6',
      tone: 'lime',
      icon: <TrendingUp size={18} />
    }
  ];

  const goalsPerMatch = (meta.goalsScored / meta.matchesPlayed).toFixed(2);
  const facts = [
    {
      label: 'Goals scored',
      value: meta.goalsScored.toLocaleString('en-GB'),
      sub: `${goalsPerMatch} per match`
    },
    {
      label: 'Matches played',
      value: meta.matchesPlayed.toLocaleString('en-GB'),
      sub:
        meta.matchesPlayed === 0
          ? 'No matches played yet'
          : `${meta.dataThrough} of ${meta.totalMatchdays} complete`
    },
    {
      label: 'Average attendance',
      value: meta.averageAttendance.toLocaleString('en-GB'),
      sub: meta.averageAttendanceGames
        ? `from ${meta.averageAttendanceGames} home matches`
        : 'per league match'
    },
    {
      label: 'Clubs',
      value: meta.totalClubs.toLocaleString('en-GB'),
      sub: '3 promotion places'
    }
  ];

  const attackAverage = attackTeam.played > 0 ? (meta.bestAttack.value / attackTeam.played).toFixed(2) : '0.00';

  return (
    <div className="stats-grid">
      <section className="card scorers-card" aria-labelledby="top-scorers-title">
        <div className="card-head card-head--simple">
          <div>
            <h3 id="top-scorers-title">Top scorers</h3>
            <p>The Championship golden boot race</p>
          </div>
          <span className="card-icon card-icon--lime" aria-hidden="true">
            <Trophy size={18} />
          </span>
        </div>

        <div className="scorer-list">
          {visibleScorers.map((scorer) => {
            const team = teamsById[scorer.teamId];
            const barColor = team.abbr === 'DER' ? '#231F20' : team.color;
            return (
              <button
                key={`${scorer.rank}-${scorer.player}`}
                type="button"
                className="scorer-row"
                onClick={() => onOpenTeam(scorer.teamId)}
                aria-label={`${scorer.player}, ${team.name}, ${scorer.goals} goals. Open club profile.`}
              >
                <span className="scorer-rank">{scorer.rank}</span>
                <Crest team={team} size={24} />
                <span className="scorer-info">
                  <strong>{scorer.player}</strong>
                  <small>{team.shortName}</small>
                </span>
                <span className="scorer-bar" aria-hidden="true">
                  <i
                    style={{
                      width: `${(scorer.goals / maxGoals) * 100}%`,
                      backgroundColor: barColor
                    }}
                  />
                </span>
                <span className="scorer-goals">{scorer.goals}</span>
              </button>
            );
          })}
        </div>

        <div className="scorer-foot">
          <button
            type="button"
            className="link-btn"
            onClick={() => setExpanded((value) => !value)}
            aria-expanded={expanded}
          >
            {expanded ? 'Show top eight' : `Show all ${topScorers.length} scorers`}
            {expanded ? (
              <ChevronUp size={16} aria-hidden="true" />
            ) : (
              <ChevronDown size={16} aria-hidden="true" />
            )}
          </button>
          <span>{updatedLabel}</span>
        </div>
      </section>

      <section className="card leaders-card" aria-labelledby="club-leaders-title">
        <div className="card-head card-head--simple">
          <div>
            <h3 id="club-leaders-title">Club leaders</h3>
            <p>The best of the season so far</p>
          </div>
          <span className="card-icon card-icon--blue" aria-hidden="true">
            <Award size={18} />
          </span>
        </div>

        <div className="leader-list">
          {leaders.map((item) => (
            <button
              key={item.label}
              type="button"
              className="leader-item"
              onClick={() => onOpenTeam(item.team.id)}
              aria-label={`${item.label}: ${item.team.name}, ${item.value} ${item.unit}. Open club profile.`}
            >
              <span
                className={`leader-item__icon leader-item__icon--${item.tone}`}
                aria-hidden="true"
              >
                {item.icon}
              </span>
              <span className="leader-item__body">
                <small>{item.label}</small>
                <span className="leader-item__team">
                  <Crest team={item.team} size={21} />
                  <strong>{item.team.shortName}</strong>
                </span>
              </span>
              <span className="leader-item__value">
                <strong>{item.value}</strong>
                <small>{item.unit}</small>
              </span>
            </button>
          ))}
        </div>

        <div className="leader-callout">
          <strong>{attackAverage}</strong>
          <span>
            <b>{attackTeam.shortName}</b> score this many goals per game — the sharpest attack in
            the league.
          </span>
        </div>
      </section>

      <section className="card facts-card" aria-labelledby="season-facts-title">
        <div className="card-head card-head--simple">
          <div>
            <h3 id="season-facts-title">Season so far</h3>
            <p>2026/27 in numbers</p>
          </div>
          <span className="card-icon card-icon--green" aria-hidden="true">
            <BarChart3 size={18} />
          </span>
        </div>

        <div className="fact-list">
          {facts.map((fact) => (
            <div className="fact-row" key={fact.label}>
              <span className="fact-row__label">
                <strong>{fact.label}</strong>
                <small>{fact.sub}</small>
              </span>
              <b className="fact-row__value">{fact.value}</b>
            </div>
          ))}
        </div>

        <div className="fact-highlight">
          <small>Biggest win</small>
          <strong>{meta.biggestWin.headline}</strong>
          <span>{meta.biggestWin.date}</span>
        </div>
      </section>
    </div>
  );
}
