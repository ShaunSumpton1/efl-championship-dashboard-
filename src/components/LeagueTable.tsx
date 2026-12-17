import { useMemo, useState } from 'react';
import { ArrowDown, ArrowUp, Search, X } from 'lucide-react';
import type { FormResult, MatchResult, Meta, SplitStats, Team, TeamStatus } from '../types';
import { deductionShortNote, formatGd } from '../lib/format';
import { buildFormTable } from '../lib/formTable';
import { Crest } from './Crest';
import { FormPills } from './FormPills';

type TableSplit = 'overall' | 'home' | 'away' | 'form';

interface TableRow {
  team: Team;
  rank: number;
  played: number;
  won: number;
  drawn: number;
  lost: number;
  gf: number;
  ga: number;
  gd: number;
  points: number;
  form?: FormResult[];
}

interface LeagueTableProps {
  teams: Team[];
  meta: Meta;
  results: MatchResult[];
  onOpenTeam: (id: string) => void;
}

const TABS: ReadonlyArray<{ id: TableSplit; label: string }> = [
  { id: 'overall', label: 'Overall' },
  { id: 'home', label: 'Home' },
  { id: 'away', label: 'Away' },
  { id: 'form', label: 'Form' }
];

const LEGEND: ReadonlyArray<{ className: TeamStatus; label: string; range: string }> = [
  { className: 'auto', label: 'Promotion', range: '1–2' },
  { className: 'semi', label: 'Semi-finals', range: '3–4' },
  { className: 'quarter', label: 'Quarter-finals', range: '5–8' },
  { className: 'relegated', label: 'Relegation', range: '22–24' }
];

const ZONE_CLASS: Record<TeamStatus, string> = {
  auto: 'zone-auto',
  semi: 'zone-semi',
  quarter: 'zone-quarter',
  relegated: 'zone-relegated',
  mid: ''
};

function toRow(team: Team, split: Exclude<TableSplit, 'form'>): TableRow {
  if (split === 'overall') {
    return {
      team,
      rank: team.rank,
      played: team.played,
      won: team.won,
      drawn: team.drawn,
      lost: team.lost,
      gf: team.gf,
      ga: team.ga,
      gd: team.gd,
      points: team.points
    };
  }

  const stats: SplitStats = team[split];
  return {
    team,
    rank: stats.rank,
    played: stats.played,
    won: stats.won,
    drawn: stats.drawn,
    lost: stats.lost,
    gf: stats.gf,
    ga: stats.ga,
    gd: stats.gd,
    points: stats.points
  };
}

export function LeagueTable({ teams, meta, results, onOpenTeam }: LeagueTableProps) {
  const [split, setSplit] = useState<TableSplit>('overall');
  const [query, setQuery] = useState('');
  const formRows = useMemo(() => buildFormTable(teams, results, 6), [teams, results]);

  const positionsLabel =
    split === 'form'
      ? 'Last six league matches'
      : meta.dataThrough === 'Pre-season'
        ? 'Pre-season standings'
        : `Positions after ${meta.dataThrough}`;
  const deductionNote = meta.deductions.length
    ? `${deductionShortNote(meta.deductions)} (applied to the overall and home tables). `
    : '';

  const rows =
    split === 'form'
      ? formRows
      : teams.map((team) => toRow(team, split)).sort((a, b) => a.rank - b.rank);
  const normalizedQuery = query.trim().toLowerCase();
  const visibleRows = normalizedQuery
    ? rows.filter(({ team }) =>
        `${team.name} ${team.shortName} ${team.abbr}`.toLowerCase().includes(normalizedQuery)
      )
    : rows;

  return (
    <section className="card table-card" aria-labelledby="league-table-title">
      <div className="card-head table-head">
        <div>
          <h3 id="league-table-title">Championship table</h3>
          <p>{positionsLabel}</p>
        </div>

        <div className="segmented" role="tablist" aria-label="Table view">
          {TABS.map((tab) => (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={split === tab.id}
              aria-controls="league-table-panel"
              className={`segmented__btn${split === tab.id ? ' is-active' : ''}`}
              onClick={() => setSplit(tab.id)}
            >
              {tab.label}
            </button>
          ))}
        </div>
      </div>

      <div className="table-tools">
        {split === 'overall' ? (
          <div className="legend" aria-label="Table key">
            {LEGEND.map((item) => (
              <span key={item.className} className="legend__item">
                <i className={`legend__dot legend__dot--${item.className}`} aria-hidden="true" />
                {item.label} <b>{item.range}</b>
              </span>
            ))}
          </div>
        ) : (
          <p className="split-note">
            {split === 'home'
              ? 'Home-only records. Ranked by points, then goal difference.'
              : split === 'away'
                ? 'Away-only records. Ranked by points, then goal difference.'
                : 'Last six league matches. Ranked by points, then goal difference, then goals scored.'}
          </p>
        )}

        <label className="search-field">
          <Search size={16} aria-hidden="true" />
          <span className="sr-only">Find a club</span>
          <input
            type="search"
            value={query}
            onChange={(event) => setQuery(event.target.value)}
            placeholder="Find a club"
            autoComplete="off"
          />
          {query && (
            <button
              type="button"
              className="search-field__clear"
              onClick={() => setQuery('')}
              aria-label="Clear club search"
            >
              <X size={14} aria-hidden="true" />
            </button>
          )}
        </label>
      </div>

      <div className="table-scroll" id="league-table-panel" role="tabpanel">
        <table className="league-table">
          <caption className="sr-only">
            EFL Championship table,{' '}
            {split === 'form' ? 'last six league matches' : `${split} view`}, after{' '}
            {meta.dataThrough}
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
                <abbr title="Played">P</abbr>
              </th>
              <th scope="col" className="cell-num col-wdl">
                <abbr title="Won">W</abbr>
              </th>
              <th scope="col" className="cell-num col-wdl">
                <abbr title="Drawn">D</abbr>
              </th>
              <th scope="col" className="cell-num col-wdl">
                <abbr title="Lost">L</abbr>
              </th>
              <th scope="col" className="cell-num col-gfga">
                <abbr title="Goals for">GF</abbr>
              </th>
              <th scope="col" className="cell-num col-gfga">
                <abbr title="Goals against">GA</abbr>
              </th>
              <th scope="col" className="cell-num">
                <abbr title="Goal difference">GD</abbr>
              </th>
              <th scope="col" className="cell-num">
                <abbr title="Points">Pts</abbr>
              </th>
              <th scope="col" className="col-form">
                Form
              </th>
            </tr>
          </thead>
          <tbody>
            {visibleRows.length === 0 ? (
              <tr>
                <td colSpan={11}>
                  <div className="table-empty">
                    <span className="table-empty__icon" aria-hidden="true">
                      <Search size={20} />
                    </span>
                    <strong>No clubs found</strong>
                    <p>Try a different club name or abbreviation.</p>
                    <button type="button" className="link-btn" onClick={() => setQuery('')}>
                      Clear search
                    </button>
                  </div>
                </td>
              </tr>
            ) : (
              visibleRows.map((row) => {
                const { team } = row;
                const movement = split === 'overall' ? team.rankPrevious - team.rank : 0;
                const zoneClass = split === 'overall' ? ZONE_CLASS[team.status] : '';
                const movementLabel =
                  Math.abs(movement) === 1 ? '1 place' : `${Math.abs(movement)} places`;

                return (
                  <tr
                    key={team.id}
                    className={`table-row ${zoneClass}`.trim()}
                    onClick={() => onOpenTeam(team.id)}
                  >
                    <td className="cell-rank">
                      <span className="rank-num">{row.rank}</span>
                      {movement !== 0 && (
                        <span
                          className={`rank-move rank-move--${movement > 0 ? 'up' : 'down'}`}
                          title={`${movement > 0 ? 'Up' : 'Down'} ${movementLabel} since the previous matchday`}
                        >
                          {movement > 0 ? (
                            <ArrowUp size={11} aria-hidden="true" />
                          ) : (
                            <ArrowDown size={11} aria-hidden="true" />
                          )}
                          <span className="sr-only">
                            {movement > 0 ? 'Up' : 'Down'} {movementLabel}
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

                    <td className="cell-num">{row.played}</td>
                    <td className="cell-num col-wdl">{row.won}</td>
                    <td className="cell-num col-wdl">{row.drawn}</td>
                    <td className="cell-num col-wdl">{row.lost}</td>
                    <td className="cell-num col-gfga">{row.gf}</td>
                    <td className="cell-num col-gfga">{row.ga}</td>
                    <td className="cell-num cell-gd">{formatGd(row.gd)}</td>
                    <td className="cell-num cell-pts">{row.points}</td>
                    <td className="col-form">
                      <FormPills form={row.form ?? team.form} size="sm" />
                    </td>
                  </tr>
                );
              })
            )}
          </tbody>
        </table>
      </div>

      <div className="table-foot">
        <p>
          {split === 'form' ? (
            <>
              <strong>P</strong> played · <strong>GD</strong> goal difference ·{' '}
              <strong>Pts</strong> points from the last six league matches.
            </>
          ) : (
            <>
              <strong>P</strong> played · <strong>GD</strong> goal difference ·{' '}
              <strong>Pts</strong> points. {deductionNote}1–2 go up automatically; 3–8 enter the
              play-offs; 22–24 are relegated.
            </>
          )}
        </p>
        <span className="table-foot__hint">Select a club for its profile</span>
      </div>
    </section>
  );
}
