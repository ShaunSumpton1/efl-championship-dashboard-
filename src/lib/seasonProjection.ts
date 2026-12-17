import type { Fixture, Team } from '../types';
import { buildExpectedGoals } from './matchPreview';

export interface ProjectionRow {
  team: Team;
  rank: number;
  movement: number;
  points: number;
  goalDifference: number;
  goalsFor: number;
  title: number;
  topTwo: number;
  playoffs: number;
  relegation: number;
}

export interface SeasonProjection {
  rows: ProjectionRow[];
  simulations: number;
  remainingMatches: number;
}

const DEFAULT_SIMULATIONS = 1200;
const SEED = 0x5eed1234;

function createRandom(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let value = state;
    value = Math.imul(value ^ (value >>> 15), value | 1);
    value ^= value + Math.imul(value ^ (value >>> 7), value | 61);
    return ((value ^ (value >>> 14)) >>> 0) / 4294967296;
  };
}

function samplePoisson(mean: number, random: () => number): number {
  const safeMean = Math.max(0.05, mean);
  const limit = Math.exp(-safeMean);
  let product = 1;
  let goals = 0;
  do {
    goals += 1;
    product *= random();
  } while (product > limit && goals < 20);
  return goals - 1;
}

function emptyProbabilities() {
  return {
    title: 0,
    topTwo: 0,
    playoffs: 0,
    relegation: 0,
    finishSum: 0,
    pointsSum: 0,
    gdSum: 0,
    gfSum: 0
  };
}

export function buildSeasonProjection(
  teams: Team[],
  remainingFixtures: Fixture[],
  simulations = DEFAULT_SIMULATIONS
): SeasonProjection {
  if (teams.length === 0) {
    return { rows: [], simulations, remainingMatches: remainingFixtures.length };
  }

  const teamById = new Map(teams.map((team) => [team.id, team]));
  const scheduled = [];
  for (const fixture of remainingFixtures) {
    const home = teamById.get(fixture.homeId);
    const away = teamById.get(fixture.awayId);
    if (!home || !away) continue;
    const { homeXg, awayXg } = buildExpectedGoals(home, away, teams);
    scheduled.push({ homeId: home.id, awayId: away.id, homeXg, awayXg });
  }

  if (scheduled.length === 0) {
    const rows = [...teams]
      .sort(
        (a, b) =>
          a.rank - b.rank
      )
      .map((team) => ({
        team,
        rank: team.rank,
        movement: 0,
        points: team.points,
        goalDifference: team.gd,
        goalsFor: team.gf,
        title: team.rank === 1 ? 100 : 0,
        topTwo: team.rank <= 2 ? 100 : 0,
        playoffs: team.rank >= 3 && team.rank <= 8 ? 100 : 0,
        relegation: team.rank >= 22 ? 100 : 0
      }));
    return { rows, simulations: 0, remainingMatches: 0 };
  }

  const teamIndex = new Map(teams.map((team, index) => [team.id, index]));
  const fixtureIndexes = scheduled.map((fixture) => ({
    homeIndex: teamIndex.get(fixture.homeId) ?? 0,
    awayIndex: teamIndex.get(fixture.awayId) ?? 0,
    homeXg: fixture.homeXg,
    awayXg: fixture.awayXg
  }));
  const basePoints = teams.map((team) => team.points);
  const baseGd = teams.map((team) => team.gd);
  const baseGf = teams.map((team) => team.gf);
  const probabilities = teams.map(() => emptyProbabilities());
  const random = createRandom(SEED);
  const teamOrder = teams.map((_, index) => index);

  for (let run = 0; run < simulations; run += 1) {
    const points = [...basePoints];
    const gd = [...baseGd];
    const gf = [...baseGf];

    for (const fixture of fixtureIndexes) {
      const homeGoals = samplePoisson(fixture.homeXg, random);
      const awayGoals = samplePoisson(fixture.awayXg, random);
      const home = fixture.homeIndex;
      const away = fixture.awayIndex;

      gf[home] += homeGoals;
      gf[away] += awayGoals;
      gd[home] += homeGoals - awayGoals;
      gd[away] += awayGoals - homeGoals;

      if (homeGoals > awayGoals) {
        points[home] += 3;
      } else if (homeGoals === awayGoals) {
        points[home] += 1;
        points[away] += 1;
      } else {
        points[away] += 3;
      }
    }

    const order = [...teamOrder].sort(
      (a, b) =>
        points[b] - points[a] ||
        gd[b] - gd[a] ||
        gf[b] - gf[a] ||
        teams[a].rank - teams[b].rank
    );

    order.forEach((index, position) => {
      const rank = position + 1;
      const stats = probabilities[index];
      stats.finishSum += rank;
      stats.pointsSum += points[index];
      stats.gdSum += gd[index];
      stats.gfSum += gf[index];
      if (rank === 1) stats.title += 1;
      if (rank <= 2) stats.topTwo += 1;
      else if (rank <= 8) stats.playoffs += 1;
      else if (rank >= 22) stats.relegation += 1;
    });
  }

  const rows = teams
    .map((team, index) => {
      const stats = probabilities[index];
      return {
        team,
        averageFinish: stats.finishSum / simulations,
        rank: 0,
        movement: 0,
        points: Math.round(stats.pointsSum / simulations),
        goalDifference: Math.round(stats.gdSum / simulations),
        goalsFor: Math.round(stats.gfSum / simulations),
        title: (stats.title / simulations) * 100,
        topTwo: (stats.topTwo / simulations) * 100,
        playoffs: (stats.playoffs / simulations) * 100,
        relegation: (stats.relegation / simulations) * 100
      };
    })
    .sort(
      (a, b) =>
        a.averageFinish - b.averageFinish ||
        b.points - a.points ||
        b.goalDifference - a.goalDifference ||
        a.team.rank - b.team.rank
    )
    .map(({ averageFinish: _averageFinish, ...row }, index) => ({
      ...row,
      rank: index + 1,
      movement: row.team.rank - (index + 1)
    }));

  return { rows, simulations, remainingMatches: scheduled.length };
}
