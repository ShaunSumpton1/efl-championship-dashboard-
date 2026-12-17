import type { FormResult, MatchResult, Team } from '../types';

export interface FormTableRow {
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
  form: FormResult[];
}

interface TeamMatch {
  outcome: FormResult;
  gf: number;
  ga: number;
}

function outcomeFor(goalsFor: number, goalsAgainst: number): FormResult {
  if (goalsFor > goalsAgainst) return 'W';
  if (goalsFor === goalsAgainst) return 'D';
  return 'L';
}

export function buildFormTable(
  teams: Team[],
  results: MatchResult[],
  windowSize = 6
): FormTableRow[] {
  const matchesByTeam = new Map<string, TeamMatch[]>(
    teams.map((team) => [team.id, []])
  );

  const sortedResults = [...results].sort(
    (a, b) =>
      a.date.localeCompare(b.date) ||
      a.matchday - b.matchday ||
      a.id.localeCompare(b.id)
  );

  for (const result of sortedResults) {
    const homeMatches = matchesByTeam.get(result.homeId);
    const awayMatches = matchesByTeam.get(result.awayId);
    const homeOutcome = outcomeFor(result.homeGoals, result.awayGoals);
    const awayOutcome = outcomeFor(result.awayGoals, result.homeGoals);

    if (homeMatches) {
      homeMatches.push({
        outcome: homeOutcome,
        gf: result.homeGoals,
        ga: result.awayGoals
      });
    }
    if (awayMatches) {
      awayMatches.push({
        outcome: awayOutcome,
        gf: result.awayGoals,
        ga: result.homeGoals
      });
    }
  }

  const rows = teams.map((team) => {
    const recent = (matchesByTeam.get(team.id) ?? []).slice(-windowSize);
    let won = 0;
    let drawn = 0;
    let lost = 0;
    let gf = 0;
    let ga = 0;

    for (const match of recent) {
      gf += match.gf;
      ga += match.ga;
      if (match.outcome === 'W') won += 1;
      else if (match.outcome === 'D') drawn += 1;
      else lost += 1;
    }

    return {
      team,
      rank: 0,
      played: recent.length,
      won,
      drawn,
      lost,
      gf,
      ga,
      gd: gf - ga,
      points: won * 3 + drawn,
      form: recent.map((match) => match.outcome)
    };
  });

  rows.sort(
    (a, b) =>
      b.points - a.points ||
      b.gd - a.gd ||
      b.gf - a.gf ||
      a.team.rank - b.team.rank
  );
  rows.forEach((row, index) => {
    row.rank = index + 1;
  });

  return rows;
}
