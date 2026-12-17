import { Flame } from 'lucide-react';
import type { Team } from '../types';
import { Crest } from './Crest';
import { FormPills } from './FormPills';

interface FormGuideProps {
  teams: Team[];
  onOpenTeam: (id: string) => void;
}

export function FormGuide({ teams, onOpenTeam }: FormGuideProps) {
  const inForm = [...teams]
    .sort((a, b) => b.formPoints - a.formPoints || b.gd - a.gd || a.rank - b.rank)
    .slice(0, 5);

  return (
    <section className="card form-card" aria-labelledby="form-guide-title">
      <div className="card-head card-head--simple">
        <div>
          <h3 id="form-guide-title">Form guide</h3>
          <p>Top five clubs · last six league matches</p>
        </div>
        <span className="card-icon card-icon--amber" aria-hidden="true">
          <Flame size={18} />
        </span>
      </div>

      <div className="form-list">
        {inForm.map((team, index) => (
          <button
            key={team.id}
            type="button"
            className="form-row"
            onClick={() => onOpenTeam(team.id)}
            aria-label={`Open ${team.name} season profile`}
          >
            <span className="form-row__rank">{index + 1}</span>
            <Crest team={team} size={24} />
            <span className="form-row__name">{team.shortName}</span>
            <FormPills form={team.form6} size="sm" />
            <span className="form-row__pts">
              <strong>{team.formPoints}</strong>
              <small>pts</small>
            </span>
          </button>
        ))}
      </div>

      <p className="form-card__foot">Form points from the last six matches, oldest to newest.</p>
    </section>
  );
}
