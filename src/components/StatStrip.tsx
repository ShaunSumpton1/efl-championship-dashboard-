import { Activity, Target, Trophy, Users } from 'lucide-react';
import type { ChampionshipData } from '../types';
import { Crest } from './Crest';

interface StatStripProps {
  data: ChampionshipData;
}

export function StatStrip({ data }: StatStripProps) {
  const { meta, teams } = data;
  const leader = teams[0];
  const scorerTeam = teams.find((team) => team.id === meta.topScorer.teamId) ?? leader;
  const goalsPerMatch = (meta.matchesPlayed > 0 ? meta.goalsScored / meta.matchesPlayed : 0).toFixed(2);

  return (
    <div className="container stat-strip">
      <article className="stat-card">
        <div className="stat-card__top">
          <span className="stat-card__icon stat-card__icon--lime" aria-hidden="true">
            <Trophy size={18} />
          </span>
          <span className="stat-card__label">League leaders</span>
        </div>
        <div className="stat-card__value">
          {leader.points}
          <span>pts</span>
        </div>
        <div className="stat-card__sub">
          <Crest team={leader} size={17} />
          <span>
            <strong>{leader.shortName}</strong> · GD {leader.gd > 0 ? `+${leader.gd}` : leader.gd}
          </span>
        </div>
      </article>

      <article className="stat-card">
        <div className="stat-card__top">
          <span className="stat-card__icon stat-card__icon--amber" aria-hidden="true">
            <Target size={18} />
          </span>
          <span className="stat-card__label">Top scorer</span>
        </div>
        <div className="stat-card__value">
          {meta.topScorer.goals}
          <span>goals</span>
        </div>
        <div className="stat-card__sub">
          <Crest team={scorerTeam} size={17} />
          <span>
            <strong>{meta.topScorer.name}</strong> · {scorerTeam.shortName}
          </span>
        </div>
      </article>

      <article className="stat-card">
        <div className="stat-card__top">
          <span className="stat-card__icon stat-card__icon--blue" aria-hidden="true">
            <Activity size={18} />
          </span>
          <span className="stat-card__label">Goals per match</span>
        </div>
        <div className="stat-card__value">
          {goalsPerMatch}
          <span>avg</span>
        </div>
        <div className="stat-card__sub">
          <span>
            <strong>{meta.goalsScored}</strong> goals in {meta.matchesPlayed} matches
          </span>
        </div>
      </article>

      <article className="stat-card">
        <div className="stat-card__top">
          <span className="stat-card__icon stat-card__icon--green" aria-hidden="true">
            <Users size={18} />
          </span>
          <span className="stat-card__label">Average attendance</span>
        </div>
        <div className="stat-card__value">
          {meta.averageAttendance.toLocaleString('en-GB')}
          <span>fans</span>
        </div>
        <div className="stat-card__sub">
          <span>
            {meta.averageAttendanceGames
              ? `from ${meta.averageAttendanceGames} home matches`
              : 'across the Championship'}
          </span>
        </div>
      </article>
    </div>
  );
}
