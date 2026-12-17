import { ArrowRight, Clock, MapPin } from 'lucide-react';
import type { Fixture, Team } from '../types';
import type { SectionId } from '../navigation';
import { Crest } from './Crest';

interface NextUpProps {
  fixtures: Fixture[];
  teamsById: Record<string, Team>;
  onNavigate: (id: SectionId) => void;
  onOpenTeam: (id: string) => void;
}

export function NextUp({ fixtures, teamsById, onNavigate, onOpenTeam }: NextUpProps) {
  const fixture = fixtures[0];

  if (!fixture) return null;

  const home = teamsById[fixture.homeId];
  const away = teamsById[fixture.awayId];

  return (
    <section className="nextup" aria-labelledby="nextup-title">
      <div className="nextup__head">
        <span className="nextup__eyebrow" id="nextup-title">
          Next up
        </span>
        <span className="nextup__pill">Matchday {fixture.matchday}</span>
      </div>

      <div className="nextup__when">
        <Clock size={14} aria-hidden="true" />
        <span>
          {fixture.shortDate} · {fixture.time} <small>UK</small>
        </span>
      </div>

      <div className="nextup__match">
        <button
          type="button"
          className="nextup__team"
          onClick={() => onOpenTeam(home.id)}
          aria-label={`Open ${home.name} season profile`}
        >
          <span className="nextup__crest">
            <Crest team={home} size={54} />
          </span>
          <strong>{home.shortName}</strong>
        </button>

        <span className="nextup__vs" aria-hidden="true">
          VS
        </span>

        <button
          type="button"
          className="nextup__team"
          onClick={() => onOpenTeam(away.id)}
          aria-label={`Open ${away.name} season profile`}
        >
          <span className="nextup__crest">
            <Crest team={away} size={54} />
          </span>
          <strong>{away.shortName}</strong>
        </button>
      </div>

      <div className="nextup__venue">
        <MapPin size={14} aria-hidden="true" />
        {fixture.venue}
      </div>

      <button type="button" className="nextup__link" onClick={() => onNavigate('matches')}>
        See all fixtures
        <ArrowRight size={16} aria-hidden="true" />
      </button>
    </section>
  );
}
