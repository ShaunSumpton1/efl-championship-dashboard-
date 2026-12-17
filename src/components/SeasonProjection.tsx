import { useMemo } from 'react';
import { ArrowDown, ArrowUp, TrendingUp } from 'lucide-react';
import type { Fixture, Team } from '../types';
import { formatGd } from '../lib/format';
import { buildSeasonProjection } from '../lib/seasonProjection';
import { Crest } from './Crest';

interface SeasonProjectionProps {
  teams: Team[];
  remainingFixtures: Fixture[];
  onOpenTeam: (id: string) => void;
}

function formatProbability(value: number): string {
  if (value <= 0) return '0%';
  if (value < 1) return '<1%';
  if (value > 99 && value < 100) return '>99%';
  return `${Math.round(value)}%`;
}

export function SeasonProjection({
  teams,
  remainingFixtures,
  onOpenTeam
}: SeasonProjectionProps) {
  const projection = useMemo(
    () => buildSeasonProjection(teams, remainingFixtures),
    [teams, remainingFixtures]
  );

  if (projection.rows.length === 0) return null;

  const { rows } = projection;
  const titleFavourite = [...rows].sort((a, b) => b.title - a.title)[0];
  const second = rows[1];
  const playOffLine = rows[7];
  const dropLine = rows[21];

  const highlights = [
    {
      label: 'Title favourite',
      team: titleFavourite.team,
      value: titleFavourite.team.shortName,
      sub: `${formatProbability(titleFavourite.title)} title chance`
    },
    {
      label: 'Projected top two',
      team: rows[0].team,
      value: second ? `${rows[0].team.shortName} · ${second.team.shortName}` : rows[0].team.shortName,
      sub: 'Automatic promotion'
    },
    {
      label: 'Play-off line',
      team: playOffLine?.team,
      value: playOffLine ? playOffLine.team.shortName : '—',
      sub: playOffLine
        ? `8th · ${playOffLine.points} pts · ${formatProbability(playOffLine.playoffs)} in top eight`
        : 'No play-off line'
    },
    {
      label: 'Relegation line',
      team: dropLine?.team,
      value: dropLine ? dropLine.team.shortName : '—',
      sub: dropLine
        ? `22nd · ${dropLine.points} pts · ${formatProbability(dropLine.relegation)} to go down`
        : 'No relegation line'
    }
  ];

  return (
    <section className="card projection-card" aria-labelledby="season-projection-title">
      <div className="card-head projection-head">
        <div>
          <span className="projection-eyebrow">
            <TrendingUp size={13} aria-hidden="true" />
            Projected finish
          </span>
          <h3 id="season-projection-title">Season projection</h3>
          <p>
            Final table from {projection.remainingMatches} remaining{' '}
            {projection.remainingMatches === 1 ? 'fixture' : 'fixtures'}
            {projection.simulations > 0
              ? ` · ${projection.simulations.toLocaleString('en-GB')} simulations`
              : ''}
          </p>
        </div>
        <span className="projection-badge">Projected</span>
      </div>

      <div className="projection-highlights" aria-label="Projected season highlights">
        {highlights.map((item) => (
          <div className="projection-highlight" key={item.label}>
            <small>{item.label}</small>
            <strong>
              {item.team && <Crest team={item.team} size={20} />}
              {item.value}
            </strong>
            <span>{item.sub}</span>
          </div>
        ))}
      </div>

      <div className="table-scroll">
        <table className="league-table projection-table">
          <caption className="sr-only">
            Projected final Championship table after all remaining fixtures
          </caption>
          <thead>
            <tr>
              <th scope="col" className="cell-rank">
                #
              </th>
              <th scope="col" className="cell-club">
                Club
              </th>
              <th scope="col" className="cell-num">
                <abbr title="Projected points">Pts</abbr>
              </th>
              <th scope="col" className="cell-num col-gd">
                <abbr title="Projected goal difference">GD</abbr>
              </th>
              <th scope="col" className="cell-num col-title">
                <abbr title="Chance of finishing first">Title</abbr>
              </th>
              <th scope="col" className="cell-num col-promotion">
                <abbr title="Chance of automatic promotion (top two)">Top 2</abbr>
              </th>
              <th scope="col" className="cell-num col-playoffs">
                <abbr title="Chance of finishing 3rd to 8th">Play-offs</abbr>
              </th>
              <th scope="col" className="cell-num col-relegation">
                <abbr title="Chance of finishing 22nd to 24th">Relegated</abbr>
              </th>
            </tr>
          </thead>
          <tbody>
            {rows.map((row) => {
              const { team } = row;
              const zoneClass =
                row.rank <= 2
                  ? 'zone-auto'
                  : row.rank <= 4
                    ? 'zone-semi'
                    : row.rank <= 8
                      ? 'zone-quarter'
                      : row.rank >= 22
                        ? 'zone-relegated'
                        : '';
              const movementLabel =
                Math.abs(row.movement) === 1 ? '1 place' : `${Math.abs(row.movement)} places`;

              return (
                <tr
                  key={team.id}
                  className={`table-row ${zoneClass}`.trim()}
                  onClick={() => onOpenTeam(team.id)}
                >
                  <td className="cell-rank">
                    <span className="rank-num">{row.rank}</span>
                    {row.movement !== 0 && (
                      <span
                        className={`rank-move rank-move--${row.movement > 0 ? 'up' : 'down'}`}
                        title={`Projected ${row.movement > 0 ? 'up' : 'down'} ${movementLabel} from the current table`}
                      >
                        {row.movement > 0 ? (
                          <ArrowUp size={11} aria-hidden="true" />
                        ) : (
                          <ArrowDown size={11} aria-hidden="true" />
                        )}
                        <span className="sr-only">
                          Projected {row.movement > 0 ? 'up' : 'down'} {movementLabel}
                        </span>
                      </span>
                    )}
                  </td>

                  <td className="cell-club">
                    <button
                      type="button"
                      className="team-link"
                      onClick={(event) => {
                        event.stopPropagation();
                        onOpenTeam(team.id);
                      }}
                      aria-label={`Open ${team.name} season profile`}
                    >
                      <Crest team={team} size={28} />
                      <span className="team-link__full">{team.name}</span>
                      <span className="team-link__short">{team.shortName}</span>
                    </button>
                  </td>

                  <td className="cell-num cell-pts">{row.points}</td>
                  <td className="cell-num cell-gd col-gd">{formatGd(row.goalDifference)}</td>
                  <td className="cell-num col-title">{formatProbability(row.title)}</td>
                  <td className="cell-num col-promotion">{formatProbability(row.topTwo)}</td>
                  <td className="cell-num col-playoffs">{formatProbability(row.playoffs)}</td>
                  <td className="cell-num col-relegation">
                    {formatProbability(row.relegation)}
                  </td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>

      <div className="projection-foot">
        <p>
          <strong>How it works:</strong> each remaining fixture is simulated using the match
          preview model, based on this season&rsquo;s home and away scoring rates. Top 2 includes
          the title. This is a projection, not a guarantee.
        </p>
      </div>
    </section>
  );
}
