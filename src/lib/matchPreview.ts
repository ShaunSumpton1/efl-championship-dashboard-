import headToHeadData from '../data/headToHead.json';
import type { MatchResult, SplitStats, Team } from '../types';

export interface PreviewRecord {
  played: number;
  won: number;
  drawn: number;
  lost: number;
  gf: number;
  ga: number;
  points: number;
  gfPerGame: number;
  gaPerGame: number;
  pointsPerGame: number;
}

export interface PreviewMeeting {
  date: string;
  homeId: string;
  awayId: string;
  homeGoals: number;
  awayGoals: number;
}

export interface PreviewHeadToHead {
  played: number;
  homeWins: number;
  draws: number;
  awayWins: number;
  homeGoals: number;
  awayGoals: number;
  recent: PreviewMeeting[];
  fromSeason: string;
}

export interface MatchPreview {
  homeWin: number;
  draw: number;
  awayWin: number;
  homeXg: number;
  awayXg: number;
  likelyScore: { home: number; away: number; probability: number };
  bothTeamsToScore: number;
  over25: number;
  homeCleanSheet: number;
  awayCleanSheet: number;
  homeRecord: PreviewRecord;
  awayRecord: PreviewRecord;
  h2h: PreviewHeadToHead;
}

interface HeadToHeadDataset {
  fromSeason: string;
  teams: string[];
  meetings: Record<string, [string, number, number, number, number, number][]>;
}

const H2H_DATA = headToHeadData as unknown as HeadToHeadDataset;

const FALLBACK_HOME_GOALS = 1.45;
const FALLBACK_AWAY_GOALS = 1.15;
const PRIOR_MATCHES = 6;
const MAX_GOALS = 10;
const MIN_XG = 0.2;
const MAX_XG = 4;

function clamp(value: number, min: number, max: number): number {
  return Math.min(max, Math.max(min, value));
}

function shrinkRate(goals: number, matches: number, baseline: number): number {
  return (goals + baseline * PRIOR_MATCHES) / (matches + PRIOR_MATCHES);
}

function poisson(goals: number, mean: number): number {
  let probability = Math.exp(-mean);
  for (let step = 1; step <= goals; step += 1) probability *= mean / step;
  return probability;
}

function percentage(probability: number): number {
  return Math.round(Math.max(0, Math.min(1, probability)) * 100);
}

function wholePercentages(probabilities: number[]): number[] {
  const raw = probabilities.map((probability) => Math.max(0, probability) * 100);
  const values = raw.map((value) => Math.floor(value));
  const remaining = 100 - values.reduce((sum, value) => sum + value, 0);
  const order = raw
    .map((value, index) => ({ index, fraction: value - Math.floor(value) }))
    .sort((a, b) => b.fraction - a.fraction);

  for (let index = 0; index < remaining; index += 1) {
    values[order[index % order.length].index] += 1;
  }
  return values;
}

function toRecord(split: SplitStats): PreviewRecord {
  const played = split.played;
  return {
    played,
    won: split.won,
    drawn: split.drawn,
    lost: split.lost,
    gf: split.gf,
    ga: split.ga,
    points: split.points,
    gfPerGame: played > 0 ? split.gf / played : 0,
    gaPerGame: played > 0 ? split.ga / played : 0,
    pointsPerGame: played > 0 ? split.points / played : 0
  };
}

function buildHeadToHead(home: Team, away: Team, results: MatchResult[]): PreviewHeadToHead {
  const pairKey = [home.id, away.id].sort().join('|');
  const meetings: PreviewMeeting[] = [];

  for (const [date, , homeIndex, awayIndex, homeGoals, awayGoals] of H2H_DATA.meetings[pairKey] ?? []) {
    meetings.push({
      date,
      homeId: H2H_DATA.teams[homeIndex],
      awayId: H2H_DATA.teams[awayIndex],
      homeGoals,
      awayGoals
    });
  }

  for (const result of results) {
    const isPair =
      (result.homeId === home.id && result.awayId === away.id) ||
      (result.homeId === away.id && result.awayId === home.id);
    if (!isPair) continue;
    meetings.push({
      date: result.date,
      homeId: result.homeId,
      awayId: result.awayId,
      homeGoals: result.homeGoals,
      awayGoals: result.awayGoals
    });
  }

  let homeWins = 0;
  let draws = 0;
  let awayWins = 0;
  let homeGoals = 0;
  let awayGoals = 0;

  for (const meeting of meetings) {
    const homeSideGoals = meeting.homeId === home.id ? meeting.homeGoals : meeting.awayGoals;
    const awaySideGoals = meeting.awayId === away.id ? meeting.awayGoals : meeting.homeGoals;
    homeGoals += homeSideGoals;
    awayGoals += awaySideGoals;
    if (homeSideGoals > awaySideGoals) homeWins += 1;
    else if (homeSideGoals === awaySideGoals) draws += 1;
    else awayWins += 1;
  }

  meetings.sort((a, b) => b.date.localeCompare(a.date));

  return {
    played: meetings.length,
    homeWins,
    draws,
    awayWins,
    homeGoals,
    awayGoals,
    recent: meetings.slice(0, 3),
    fromSeason: H2H_DATA.fromSeason
  };
}

export interface ExpectedGoals {
  homeXg: number;
  awayXg: number;
}

export function buildExpectedGoals(home: Team, away: Team, allTeams: Team[]): ExpectedGoals {
  let homeGoals = 0;
  let homeMatches = 0;
  let awayGoals = 0;
  let awayMatches = 0;

  for (const team of allTeams) {
    homeGoals += team.home.gf;
    homeMatches += team.home.played;
    awayGoals += team.away.gf;
    awayMatches += team.away.played;
  }

  const leagueHomeAvg =
    homeMatches > 0 && homeGoals > 0 ? homeGoals / homeMatches : FALLBACK_HOME_GOALS;
  const leagueAwayAvg =
    awayMatches > 0 && awayGoals > 0 ? awayGoals / awayMatches : FALLBACK_AWAY_GOALS;

  const homeAttack = shrinkRate(home.home.gf, home.home.played, leagueHomeAvg) / leagueHomeAvg;
  const awayDefence = shrinkRate(away.away.ga, away.away.played, leagueHomeAvg) / leagueHomeAvg;
  const awayAttack = shrinkRate(away.away.gf, away.away.played, leagueAwayAvg) / leagueAwayAvg;
  const homeDefence = shrinkRate(home.home.ga, home.home.played, leagueAwayAvg) / leagueAwayAvg;

  return {
    homeXg: clamp(leagueHomeAvg * homeAttack * awayDefence, MIN_XG, MAX_XG),
    awayXg: clamp(leagueAwayAvg * awayAttack * homeDefence, MIN_XG, MAX_XG)
  };
}

export function buildMatchPreview(
  home: Team,
  away: Team,
  allTeams: Team[],
  results: MatchResult[] = []
): MatchPreview {
  const { homeXg, awayXg } = buildExpectedGoals(home, away, allTeams);

  const homeDist = Array.from({ length: MAX_GOALS + 1 }, (_, goals) => poisson(goals, homeXg));
  const awayDist = Array.from({ length: MAX_GOALS + 1 }, (_, goals) => poisson(goals, awayXg));

  let homeWin = 0;
  let draw = 0;
  let awayWin = 0;
  let bothTeamsToScore = 0;
  let over25 = 0;
  let best = { home: 0, away: 0, probability: 0 };

  for (let homeGoalsInMatch = 0; homeGoalsInMatch <= MAX_GOALS; homeGoalsInMatch += 1) {
    for (let awayGoalsInMatch = 0; awayGoalsInMatch <= MAX_GOALS; awayGoalsInMatch += 1) {
      const probability = homeDist[homeGoalsInMatch] * awayDist[awayGoalsInMatch];
      if (homeGoalsInMatch > awayGoalsInMatch) homeWin += probability;
      else if (homeGoalsInMatch === awayGoalsInMatch) draw += probability;
      else awayWin += probability;

      if (homeGoalsInMatch > 0 && awayGoalsInMatch > 0) bothTeamsToScore += probability;
      if (homeGoalsInMatch + awayGoalsInMatch >= 3) over25 += probability;

      if (probability > best.probability) {
        best = { home: homeGoalsInMatch, away: awayGoalsInMatch, probability };
      }
    }
  }

  const [homeWinPct, drawPct, awayWinPct] = wholePercentages([homeWin, draw, awayWin]);

  return {
    homeWin: homeWinPct,
    draw: drawPct,
    awayWin: awayWinPct,
    homeXg,
    awayXg,
    likelyScore: { home: best.home, away: best.away, probability: percentage(best.probability) },
    bothTeamsToScore: percentage(bothTeamsToScore),
    over25: percentage(over25),
    homeCleanSheet: percentage(awayDist[0]),
    awayCleanSheet: percentage(homeDist[0]),
    homeRecord: toRecord(home.home),
    awayRecord: toRecord(away.away),
    h2h: buildHeadToHead(home, away, results)
  };
}
