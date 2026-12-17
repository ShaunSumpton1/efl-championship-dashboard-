import { Activity } from 'lucide-react';
import type { Team } from '../types';

interface RaceSnapshotProps {
  teams: Team[];
  dataThrough: string;
}

function pointsRange(list: Team[]): string {
  if (list.length === 0) return '';
  const values = list.map((team) => team.points);
  const high = Math.max(...values);
  const low = Math.min(...values);
  return high === low ? `${high} pts` : `${high}–${low} pts`;
}

export function RaceSnapshot({ teams, dataThrough }: RaceSnapshotProps) {
  const topTwo = teams.slice(0, 2);
  const playOffs = teams.slice(2, 8);
  const dropZone = teams.slice(21, 24);
  const stateNote =
    dataThrough === 'Pre-season' ? 'Pre-season state of play' : `The state of play after ${dataThrough}`;

  return (
    <section className="card race-card" aria-labelledby="race-title">
      <div className="card-head card-head--simple">
        <div>
          <h3 id="race-title">Race snapshot</h3>
          <p>{stateNote}</p>
        </div>
        <span className="card-icon card-icon--lime" aria-hidden="true">
          <Activity size={18} />
        </span>
      </div>

      <div className="zone-bar" aria-hidden="true">
        <span className="zone-bar__seg zone-bar__seg--auto" />
        <span className="zone-bar__seg zone-bar__seg--semi" />
        <span className="zone-bar__seg zone-bar__seg--quarter" />
        <span className="zone-bar__seg zone-bar__seg--mid" />
        <span className="zone-bar__seg zone-bar__seg--relegated" />
      </div>

      <div className="race-list">
        <div className="race-row">
          <span className="race-dot race-dot--auto" aria-hidden="true" />
          <div className="race-row__text">
            <strong>Automatic promotion</strong>
            <span>{topTwo.map((team) => team.shortName).join(' · ')}</span>
          </div>
          <span className="race-row__value">{pointsRange(topTwo)}</span>
        </div>

        <div className="race-row">
          <span className="race-dot race-dot--semi" aria-hidden="true" />
          <div className="race-row__text">
            <strong>Play-off places</strong>
            <span>Six clubs · 3rd to 8th</span>
          </div>
          <span className="race-row__value">{pointsRange(playOffs)}</span>
        </div>

        <div className="race-row">
          <span className="race-dot race-dot--relegated" aria-hidden="true" />
          <div className="race-row__text">
            <strong>Relegation zone</strong>
            <span>{dropZone.map((team) => team.shortName).join(' · ')}</span>
          </div>
          <span className="race-row__value">{pointsRange(dropZone)}</span>
        </div>
      </div>

      <p className="race-card__note">
        3rd and 4th enter the play-off semi-finals. 5th to 8th start in the quarter-finals.
      </p>
    </section>
  );
}
