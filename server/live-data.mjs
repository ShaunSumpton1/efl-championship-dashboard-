import { SNAPSHOT } from './snapshot-data.mjs';

const TEAM_META = new Map(SNAPSHOT.teams.map((team) => [team.id, team]));

const BBC_BASE = 'https://www.bbc.co.uk/sport/football/championship';
const TABLE_URL = `${BBC_BASE}/table`;
const TOP_SCORERS_URL = `${BBC_BASE}/top-scorers`;
const ATTENDANCE_URL = 'https://footballgroundguide.com/news/championship-attendances';
const USER_AGENT =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

const REQUEST_TIMEOUT_MS = 15_000;
const LIVE_TTL_MS = 30_000;
const FIXTURES_FUTURE_TTL_MS = 5 * 60_000;
const RESULTS_HISTORY_TTL_MS = 30 * 60_000;
const RESPONSE_TTL_MS = LIVE_TTL_MS;
const MATCH_DETAILS_TTL_MS = 10 * 60_000;
const LIVE_MATCH_DETAILS_TTL_MS = 15_000;
const ATTENDANCE_TTL_MS = 5 * 60_000;
const MATCH_REQUEST_TIMEOUT_MS = 20_000;

const MATCHES_PER_MATCHDAY = 12;
const TOTAL_MATCHDAYS = 46;
const MAX_TOP_SCORERS = 20;
const VALID_FORM = new Set(['W', 'D', 'L']);

const pageCache = new Map();
const pendingPages = new Map();
const matchDetailsCache = new Map();
const pendingMatchDetails = new Map();
let responseCache = null;
let pendingResponse = null;
let attendanceCache = null;
let attendanceLastKnown = null;
let pendingAttendance = null;

/* ---------- BBC page fetching ---------- */

function scoresUrl(monthKey, filter) {
  return `${BBC_BASE}/scores-fixtures/${monthKey}?filter=${filter}`;
}

async function fetchPage(url, ttlMs, { allowMissing = false } = {}) {
  const cached = pageCache.get(url);
  if (cached && cached.expiresAt > Date.now()) return cached.html;

  const pending = pendingPages.get(url);
  if (pending) return pending;

  const promise = (async () => {
    const response = await fetch(url, {
      headers: {
        'user-agent': USER_AGENT,
        accept: 'text/html,application/xhtml+xml',
        'accept-language': 'en-GB,en;q=0.9'
      },
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS)
    });

    if (response.status === 404 && allowMissing) {
      pageCache.set(url, { html: '', expiresAt: Date.now() + ttlMs });
      return '';
    }

    if (!response.ok) {
      throw new Error(`BBC request failed (${response.status}) for ${url}`);
    }

    const html = await response.text();
    pageCache.set(url, { html, expiresAt: Date.now() + ttlMs });
    return html;
  })().finally(() => pendingPages.delete(url));

  pendingPages.set(url, promise);
  return promise;
}

/* ---------- League average attendance (Football Ground Guide) ---------- */

function parseIntegerText(value) {
  const digits = String(value ?? '').replace(/[^\d]/g, '');
  if (!digits) return null;
  const number = Number(digits);
  return Number.isFinite(number) ? number : null;
}

export function parseAttendanceSummary(html) {
  const kpis = [...String(html ?? '').matchAll(/<b>([\s\S]*?)<\/b>\s*<span>([\s\S]*?)<\/span>/gi)];
  let average = null;
  let games = null;
  let total = null;

  for (const match of kpis) {
    const value = parseIntegerText(match[1].replace(/<[^>]+>/g, ' '));
    const label = match[2].replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();

    if (average === null && /league average/i.test(label)) {
      average = value;
      const gamesMatch = label.match(/([\d,]+)\s*home games/i);
      games = gamesMatch ? parseIntegerText(gamesMatch[1]) : null;
    }
    if (total === null && /total spectators/i.test(label)) {
      total = value;
    }
  }

  if (!average || average < 1000 || average > 200000) {
    throw new Error('Attendance page did not include a league average');
  }

  return { average, games, total, source: 'Football Ground Guide' };
}

async function fetchAttendanceSummary() {
  if (attendanceCache && attendanceCache.expiresAt > Date.now()) return attendanceCache.data;
  if (pendingAttendance) return pendingAttendance;

  const promise = (async () => {
    const response = await fetch(ATTENDANCE_URL, {
      headers: {
        'user-agent': USER_AGENT,
        accept: 'text/html,application/xhtml+xml',
        'accept-language': 'en-GB,en;q=0.9'
      },
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS)
    });
    if (!response.ok) {
      throw new Error(`Attendance request failed (${response.status})`);
    }

    const data = parseAttendanceSummary(await response.text());
    attendanceCache = { data, expiresAt: Date.now() + ATTENDANCE_TTL_MS };
    attendanceLastKnown = data;
    return data;
  })().finally(() => {
    pendingAttendance = null;
  });

  pendingAttendance = promise;
  return promise;
}

function extractInitialData(html) {
  if (!html) return null;
  const match = html.match(/window\.__INITIAL_DATA__="((?:\\.|[^"\\])*)"/);
  if (!match) throw new Error('BBC page did not contain structured data');
  return JSON.parse(JSON.parse(`"${match[1]}"`));
}

function getKeyStartingWith(object, prefix) {
  return Object.keys(object ?? {}).find((key) => key.startsWith(prefix));
}

function parseTablePage(html) {
  const initial = extractInitialData(html);
  const key = getKeyStartingWith(initial?.data, 'football-table');
  if (!key) throw new Error('BBC table page has no table data');

  const tournament = initial.data[key].data?.tournaments?.[0];
  const participants = tournament?.stages?.[0]?.rounds?.[0]?.participants;
  if (!Array.isArray(participants) || participants.length !== SNAPSHOT.teams.length) {
    throw new Error('BBC table data does not contain all Championship clubs');
  }

  return { participants, lastUpdated: tournament?.lastUpdated ?? null };
}

function parseTopScorersPage(html) {
  const initial = extractInitialData(html);
  const key = getKeyStartingWith(initial?.data, 'football-top-scorers');
  if (!key) throw new Error('BBC top scorers page has no scorer data');

  const scorers = initial.data[key].data?.topScorers;
  if (!Array.isArray(scorers)) throw new Error('BBC top scorers page has no scorer list');
  return scorers;
}

function parseScoresPage(html) {
  const initial = extractInitialData(html);
  if (!initial) return [];

  const key = getKeyStartingWith(initial.data, 'sport-data-scores-fixtures');
  if (!key) return [];

  const data = initial.data[key].data;
  const groups = data?.eventGroups ?? [];
  return groups.flatMap((group) =>
    (group.secondaryGroups ?? []).flatMap((secondary) => secondary.events ?? [])
  );
}

/* ---------- Dates and helpers ---------- */

function monthKeyAdd(year, monthIndex, offset) {
  const date = new Date(Date.UTC(year, monthIndex + offset, 1));
  return `${date.getUTCFullYear()}-${String(date.getUTCMonth() + 1).padStart(2, '0')}`;
}

function eventDate(event) {
  if (event.date?.isoDate) return event.date.isoDate;
  return String(event.startDateTime ?? '').slice(0, 10);
}

function eventTime(event) {
  return event.time?.displayTimeUK ?? event.date?.time ?? String(event.startDateTime ?? '').slice(11, 16);
}

function eventSortKey(event) {
  return event.startDateTime ?? `${eventDate(event)}T${eventTime(event)}:00Z`;
}

function formatShortDate(dateStr) {
  return new Intl.DateTimeFormat('en-GB', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    timeZone: 'UTC'
  }).format(new Date(`${dateStr}T12:00:00Z`));
}

function formatMatchDate(dateStr) {
  return new Intl.DateTimeFormat('en-GB', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    timeZone: 'UTC'
  })
    .format(new Date(`${dateStr}T12:00:00Z`))
    .replace('Sept', 'Sep');
}

function formatUpdatedAt(date) {
  return new Intl.DateTimeFormat('en-GB', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'UTC'
  }).format(date);
}

function slugFromUrn(urn) {
  return String(urn ?? '').split(':').pop() ?? '';
}

function teamIdFromUrn(urn) {
  const slug = slugFromUrn(urn);
  return TEAM_META.has(slug) ? slug : null;
}

function requireTeamId(urn, context) {
  const teamId = teamIdFromUrn(urn);
  if (!teamId) throw new Error(`Unknown Championship club in BBC data (${context}): ${urn}`);
  return teamId;
}

function normalizeText(value) {
  return String(value ?? '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[’']/g, '')
    .toLowerCase();
}

function surnameOf(name) {
  const parts = normalizeText(name).replace(/\./g, ' ').trim().split(/\s+/);
  return parts[parts.length - 1] ?? '';
}

function firstValue(value) {
  return Array.isArray(value) ? value[0] : value;
}

const fullNameCandidates = new Map();
for (const scorer of SNAPSHOT.topScorers ?? []) {
  const key = `${scorer.teamId}|${surnameOf(scorer.player)}`;
  const names = fullNameCandidates.get(key) ?? new Set();
  names.add(scorer.player);
  fullNameCandidates.set(key, names);
}

function fullPlayerName(teamId, bbcName) {
  const names = fullNameCandidates.get(`${teamId}|${surnameOf(bbcName)}`);
  if (names && names.size === 1) return [...names][0];
  return bbcName;
}

function scorerTeamId(scorer) {
  const summary = scorer.teamsSummary ?? {};
  const badge = firstValue(summary.badgeUrn);
  const fromBadge = teamIdFromUrn(badge);
  if (fromBadge) return fromBadge;

  const names = [summary.shortNames, summary.fullNames]
    .flat()
    .filter(Boolean)
    .map(normalizeText);
  for (const team of SNAPSHOT.teams) {
    if (names.includes(normalizeText(team.shortName)) || names.includes(normalizeText(team.name))) {
      return team.id;
    }
  }
  return null;
}

function statusForRank(rank) {
  if (rank <= 2) return 'auto';
  if (rank <= 4) return 'semi';
  if (rank <= 8) return 'quarter';
  if (rank >= 22) return 'relegated';
  return 'mid';
}

function emptySplit() {
  return { rank: 0, played: 0, won: 0, drawn: 0, lost: 0, gf: 0, ga: 0, gd: 0, points: 0 };
}

function addToSplit(split, goalsFor, goalsAgainst) {
  split.played += 1;
  split.gf += goalsFor;
  split.ga += goalsAgainst;
  if (goalsFor > goalsAgainst) {
    split.won += 1;
    split.points += 3;
  } else if (goalsFor === goalsAgainst) {
    split.drawn += 1;
    split.points += 1;
  } else {
    split.lost += 1;
  }
}

/* ---------- Data normalisation ---------- */

function buildTopScorers(rawScorers) {
  const scorers = [];
  for (const raw of rawScorers) {
    const teamId = scorerTeamId(raw);
    const goals = Number(raw.goals);
    const rank = Number(raw.rank);
    if (!teamId || !Number.isFinite(goals) || !Number.isFinite(rank)) continue;

    const team = TEAM_META.get(teamId);
    scorers.push({
      rank,
      player: fullPlayerName(teamId, raw.fullName ?? 'Unknown player'),
      teamId,
      teamName: team.name,
      goals
    });
  }
  return scorers;
}

function buildResults(events) {
  const unique = new Map();
  for (const event of events) {
    if (!event?.id || event.status !== 'PostEvent') continue;
    const homeGoals = Number(event.home?.score);
    const awayGoals = Number(event.away?.score);
    if (!Number.isFinite(homeGoals) || !Number.isFinite(awayGoals)) continue;
    unique.set(event.id, event);
  }

  const sorted = [...unique.values()].sort((a, b) => eventSortKey(a).localeCompare(eventSortKey(b)));
  return sorted.map((event, index) => ({
    id: event.id,
    topicId: event.tipoTopicId ?? null,
    matchday: Math.floor(index / MATCHES_PER_MATCHDAY) + 1,
    date: eventDate(event),
    startDateTime: eventSortKey(event),
    homeId: requireTeamId(event.home?.urn, 'result'),
    awayId: requireTeamId(event.away?.urn, 'result'),
    homeGoals: Number(event.home.score),
    awayGoals: Number(event.away.score)
  }));
}

function buildBiggestWin(results, fallback) {
  let best = null;
  for (const result of results) {
    const margin = Math.abs(result.homeGoals - result.awayGoals);
    const total = result.homeGoals + result.awayGoals;
    if (!best || margin > best.margin || (margin === best.margin && total > best.total)) {
      best = { ...result, margin, total };
    }
  }
  if (!best) return fallback;
  const home = TEAM_META.get(best.homeId);
  const away = TEAM_META.get(best.awayId);
  return {
    headline: `${home.shortName} ${best.homeGoals}–${best.awayGoals} ${away.shortName}`,
    date: formatMatchDate(best.date)
  };
}

function buildHighestScoring(results, fallback) {
  let best = null;
  for (const result of results) {
    const total = result.homeGoals + result.awayGoals;
    if (!best || total > best.total) best = { ...result, total };
  }
  if (!best) return fallback;
  const home = TEAM_META.get(best.homeId);
  const away = TEAM_META.get(best.awayId);
  return {
    headline: `${home.shortName} ${best.homeGoals}–${best.awayGoals} ${away.shortName}`,
    date: formatMatchDate(best.date)
  };
}

const NON_LIVE_STATUSES = new Set([
  'preevent',
  'postevent',
  'postponed',
  'cancelled',
  'canceled',
  'abandoned',
  'suspended'
]);

export function isLiveEvent(event) {
  const status = String(event?.status ?? '').trim().toLowerCase();
  if (!status || NON_LIVE_STATUSES.has(status)) return false;

  const labels = `${event?.periodLabel?.value ?? ''} ${event?.statusComment?.value ?? ''} ${event?.periodLabel?.accessible ?? ''} ${event?.statusComment?.accessible ?? ''}`;
  if (/full time|\bft\b|postponed|cancelled|abandoned|suspended|scheduled/i.test(labels)) return false;

  if (/mid|live|progress|half|extra|penalt/.test(status)) return true;
  return event?.home?.score != null && event?.away?.score != null;
}

export function liveClockLabel(event) {
  const values = [
    event?.statusComment?.value,
    event?.periodLabel?.value,
    event?.statusComment?.accessible,
    event?.periodLabel?.accessible
  ]
    .map((value) => String(value ?? '').trim())
    .filter(Boolean);

  for (const value of values) {
    if (/^\d+'?$/.test(value) || /^\d+(\+\d+)?'$/.test(value) || /^\d+'\+\d+$/.test(value)) {
      return value;
    }
    if (/^ht$/i.test(value) || /half[\s-]?time/i.test(value)) return 'HT';
    if (/extra[\s-]?time/i.test(value)) return 'ET';
    if (/penalt/i.test(value)) return 'Pens';
    if (/second half|2nd half/i.test(value)) return '2nd half';
    if (/first half|1st half/i.test(value)) return '1st half';
  }

  const fallback = values.find((value) => !/^(in progress|live|scheduled)$/i.test(value));
  return fallback ?? 'Live';
}

export function buildMatchEntries(events, completedMatches, currentMatchday) {
  const unique = new Map();
  for (const event of events) {
    if (!event?.id || event.status === 'PostEvent') continue;
    if (!event.home?.urn || !event.away?.urn) continue;
    unique.set(event.id, event);
  }

  const sorted = [...unique.values()]
    .sort((a, b) => eventSortKey(a).localeCompare(eventSortKey(b)))
    .slice(0, TOTAL_MATCHDAYS * MATCHES_PER_MATCHDAY);

  const fixtures = [];
  const liveMatches = [];
  const remainingFixtures = [];
  for (let index = 0; index < sorted.length; index += 1) {
    const matchday = Math.floor((completedMatches + index) / MATCHES_PER_MATCHDAY) + 1;
    if (matchday > TOTAL_MATCHDAYS) break;

    const event = sorted[index];
    const homeId = requireTeamId(event.home.urn, 'fixture');
    const awayId = requireTeamId(event.away.urn, 'fixture');
    const date = eventDate(event);
    const base = {
      id: event.id,
      topicId: event.tipoTopicId ?? null,
      matchday,
      date,
      shortDate: event.date?.shortDate ?? formatShortDate(date),
      time: eventTime(event),
      homeId,
      awayId,
      venue: TEAM_META.get(homeId).venue
    };
    remainingFixtures.push(base);

    if (isLiveEvent(event)) {
      const homeGoals = Number(event.home?.score ?? event.home?.scoreUnconfirmed);
      const awayGoals = Number(event.away?.score ?? event.away?.scoreUnconfirmed);
      liveMatches.push({
        ...base,
        homeGoals: Number.isFinite(homeGoals) ? homeGoals : 0,
        awayGoals: Number.isFinite(awayGoals) ? awayGoals : 0,
        minute: liveClockLabel(event)
      });
      continue;
    }

    if (matchday <= currentMatchday + 2) fixtures.push(base);
  }
  return { fixtures, liveMatches, remainingFixtures };
}

function buildLiveData(table, rawScorers, resultEvents, fixtureEvents, now, attendance) {
  /* --- Standings --- */
  const officialTeams = table.participants
    .map((participant) => {
      const id = requireTeamId(participant.urn, 'table');
      const form6 = (participant.formGuide ?? [])
        .map((item) => (typeof item === 'string' ? item : item?.value))
        .filter((value) => VALID_FORM.has(value))
        .slice(-6);

      return {
        id,
        rank: Number(participant.rank),
        rankPrevious: Number(participant.rankPrevious ?? participant.rank),
        played: Number(participant.matchesPlayed),
        won: Number(participant.wins),
        drawn: Number(participant.draws),
        lost: Number(participant.losses),
        gf: Number(participant.goalsScoredFor),
        ga: Number(participant.goalsScoredAgainst),
        gd: Number(participant.goalDifference ?? Number(participant.goalsScoredFor) - Number(participant.goalsScoredAgainst)),
        points: Number(participant.points),
        form6
      };
    })
    .sort((a, b) => a.rank - b.rank);

  if (new Set(officialTeams.map((team) => team.id)).size !== SNAPSHOT.teams.length) {
    throw new Error('BBC table contains duplicate clubs');
  }

  const teamRankById = new Map(officialTeams.map((team) => [team.id, team.rank]));
  const totalPlayed = officialTeams.reduce((sum, team) => sum + team.played, 0);
  const completedMatches = Math.round(totalPlayed / 2);
  const goalsScored = officialTeams.reduce((sum, team) => sum + team.gf, 0);

  const completedFullMatchdays = Math.min(
    TOTAL_MATCHDAYS,
    Math.floor(completedMatches / MATCHES_PER_MATCHDAY)
  );
  const dataThrough =
    completedMatches === 0 ? 'Pre-season' : `Matchday ${Math.max(1, completedFullMatchdays)}`;
  const currentMatchday = Math.min(TOTAL_MATCHDAYS, completedFullMatchdays + 1);

  /* --- Top scorers --- */
  const allScorers = buildTopScorers(rawScorers);
  const teamTopScorer = new Map();
  for (const scorer of allScorers) {
    if (!teamTopScorer.has(scorer.teamId)) {
      teamTopScorer.set(scorer.teamId, {
        rank: scorer.rank,
        player: scorer.player,
        teamId: scorer.teamId,
        teamName: scorer.teamName,
        goals: scorer.goals
      });
    }
  }

  /* --- Results and season totals --- */
  const allResults = buildResults(resultEvents);
  const cleanSheets = new Map(SNAPSHOT.teams.map((team) => [team.id, 0]));
  const splits = new Map(
    SNAPSHOT.teams.map((team) => [team.id, { home: emptySplit(), away: emptySplit() }])
  );

  for (const result of allResults) {
    const pair = splits.get(result.homeId);
    const awayPair = splits.get(result.awayId);
    if (pair) addToSplit(pair.home, result.homeGoals, result.awayGoals);
    if (awayPair) addToSplit(awayPair.away, result.awayGoals, result.homeGoals);

    if (result.awayGoals === 0) {
      cleanSheets.set(result.homeId, (cleanSheets.get(result.homeId) ?? 0) + 1);
    }
    if (result.homeGoals === 0) {
      cleanSheets.set(result.awayId, (cleanSheets.get(result.awayId) ?? 0) + 1);
    }
  }

  /* --- Point deductions, derived from official points vs W/D/L --- */
  const deductions = [];
  for (const team of officialTeams) {
    const rawPoints = team.won * 3 + team.drawn;
    const deduction = rawPoints - team.points;
    if (deduction > 0) {
      deductions.push({
        teamId: team.id,
        teamName: TEAM_META.get(team.id).shortName,
        points: deduction
      });
      const pair = splits.get(team.id);
      if (pair) pair.home.points -= deduction;
    }
  }

  for (const pair of splits.values()) {
    for (const split of [pair.home, pair.away]) split.gd = split.gf - split.ga;
  }

  const rankSplits = (key) => {
    const order = [...splits.entries()]
      .map(([teamId, pair]) => ({ teamId, split: pair[key] }))
      .sort(
        (a, b) =>
          b.split.points - a.split.points ||
          b.split.gd - a.split.gd ||
          b.split.gf - a.split.gf ||
          (teamRankById.get(a.teamId) ?? 99) - (teamRankById.get(b.teamId) ?? 99)
      );
    order.forEach((entry, index) => {
      entry.split.rank = index + 1;
    });
  };
  rankSplits('home');
  rankSplits('away');

  /* --- Fixtures and live scores --- */
  const { fixtures, liveMatches, remainingFixtures } = buildMatchEntries(
    fixtureEvents,
    completedMatches,
    currentMatchday
  );
  const nextByTeam = new Map();
  for (const fixture of fixtures) {
    if (!nextByTeam.has(fixture.homeId)) {
      nextByTeam.set(fixture.homeId, {
        opponentId: fixture.awayId,
        venue: 'home',
        date: fixture.date,
        shortDate: fixture.shortDate,
        time: fixture.time,
        matchday: fixture.matchday
      });
    }
    if (!nextByTeam.has(fixture.awayId)) {
      nextByTeam.set(fixture.awayId, {
        opponentId: fixture.homeId,
        venue: 'away',
        date: fixture.date,
        shortDate: fixture.shortDate,
        time: fixture.time,
        matchday: fixture.matchday
      });
    }
  }

  /* --- All season results, newest first --- */
  const results = [...allResults]
    .sort((a, b) => b.startDateTime.localeCompare(a.startDateTime))
    .map(({ startDateTime: _startDateTime, ...result }) => result);

  /* --- Team list --- */
  const teams = officialTeams.map((official) => {
    const meta = TEAM_META.get(official.id);
    const pair = splits.get(official.id);
    const formPoints = official.form6.reduce((sum, value) => {
      if (value === 'W') return sum + 3;
      if (value === 'D') return sum + 1;
      return sum;
    }, 0);

    return {
      id: meta.id,
      name: meta.name,
      shortName: meta.shortName,
      abbr: meta.abbr,
      color: meta.color,
      colorAlt: meta.colorAlt,
      venue: meta.venue,
      crest: meta.crest,
      rank: official.rank,
      rankPrevious: official.rankPrevious,
      status: statusForRank(official.rank),
      played: official.played,
      won: official.won,
      drawn: official.drawn,
      lost: official.lost,
      gf: official.gf,
      ga: official.ga,
      gd: official.gd,
      points: official.points,
      form6: official.form6,
      form: official.form6.slice(-5),
      formPoints,
      home: pair.home,
      away: pair.away,
      cleanSheets: cleanSheets.get(official.id) ?? 0,
      nextFixture: nextByTeam.get(official.id) ?? null,
      topScorer: teamTopScorer.get(official.id) ?? null
    };
  });

  /* --- Season leaders and meta --- */
  const bestAttack = officialTeams.reduce((best, team) => (team.gf > best.gf ? team : best));
  const bestDefence = officialTeams.reduce((best, team) => (team.ga < best.ga ? team : best));
  const bestCleanSheets = officialTeams.reduce(
    (best, team) => {
      const value = cleanSheets.get(team.id) ?? 0;
      return value > best.value ? { teamId: team.id, value } : best;
    },
    { teamId: officialTeams[0]?.id ?? '', value: -1 }
  );

  const topScorer = allScorers[0]
    ? {
        name: allScorers[0].player,
        teamId: allScorers[0].teamId,
        teamName: allScorers[0].teamName,
        goals: allScorers[0].goals
      }
    : SNAPSHOT.meta.topScorer;

  const seasonStartYear = now.getUTCMonth() >= 7 ? now.getUTCFullYear() : now.getUTCFullYear() - 1;
  const seasonLabel = `${seasonStartYear}/${String((seasonStartYear + 1) % 100).padStart(2, '0')}`;

  const meta = {
    competition: SNAPSHOT.meta.competition,
    season: seasonLabel,
    seasonLabel,
    updatedAt: formatUpdatedAt(now),
    lastUpdatedAt: now.toISOString(),
    live: true,
    deductions,
    dataThrough,
    matchday: currentMatchday,
    totalMatchdays: TOTAL_MATCHDAYS,
    matchesPlayed: completedMatches,
    goalsScored,
    averageAttendance: attendance?.average ?? SNAPSHOT.meta.averageAttendance,
    averageAttendanceGames: attendance?.games ?? null,
    totalClubs: officialTeams.length,
    topScorer,
    biggestWin: buildBiggestWin(allResults, SNAPSHOT.meta.biggestWin),
    highestScoring: buildHighestScoring(allResults, SNAPSHOT.meta.highestScoring),
    bestAttack: { teamId: bestAttack.id, value: bestAttack.gf },
    bestDefence: { teamId: bestDefence.id, value: bestDefence.ga },
    mostCleanSheets:
      allResults.length > 0 ? bestCleanSheets : SNAPSHOT.meta.mostCleanSheets,
    sources: ['BBC Sport', ...(attendance ? [attendance.source] : [])]
  };

  return {
    meta,
    teams,
    topScorers: allScorers.slice(0, MAX_TOP_SCORERS),
    fixtures,
    liveMatches,
    remainingFixtures,
    results
  };
}

/* ---------- Match details (BBC live match page) ---------- */

const MATCH_STAT_DEFINITIONS = [
  { key: 'possession', label: 'Possession', paths: ['possessionPercentage'], decimals: 0, suffix: '%' },
  { key: 'shots', label: 'Shots', paths: ['attack.shotsTotal', 'shotsTotal'] },
  { key: 'shotsOnTarget', label: 'Shots on target', paths: ['attack.shotsOnTarget', 'shotsOnTarget'] },
  { key: 'expectedGoals', label: 'Expected goals (xG)', paths: ['expected.goals'], decimals: 2 },
  {
    key: 'passAccuracy',
    label: 'Pass accuracy',
    paths: ['distribution.accuratePassPercentage'],
    decimals: 0,
    suffix: '%'
  },
  { key: 'corners', label: 'Corners', paths: ['cornersTaken', 'cornersWon'] },
  { key: 'fouls', label: 'Fouls', paths: ['foulsCommitted'] },
  {
    key: 'yellowCards',
    label: 'Yellow cards',
    paths: ['defence.totalYellowCard'],
    zeroIfMissing: true
  },
  {
    key: 'redCards',
    label: 'Red cards',
    paths: ['defence.totalRedCard'],
    zeroIfMissing: true
  },
  { key: 'saves', label: 'Saves', paths: ['goalkeeper.shotsSaved', 'shotsSaved'] }
];

function matchHttpError(message, statusCode) {
  const error = new Error(message);
  error.statusCode = statusCode;
  return error;
}

function pickStat(stats, paths) {
  if (!stats || typeof stats !== 'object') return null;
  for (const path of paths) {
    let cursor = stats;
    for (const part of path.split('.')) cursor = cursor?.[part];
    const value = cursor && typeof cursor === 'object' && 'total' in cursor ? cursor.total : cursor;
    if (typeof value === 'number' && Number.isFinite(value)) return value;
  }
  return null;
}

function buildMatchStats(statsData) {
  const home = statsData?.homeTeam?.stats;
  const away = statsData?.awayTeam?.stats;
  if (!home || !away) return [];

  const rows = [];
  for (const definition of MATCH_STAT_DEFINITIONS) {
    let homeValue = pickStat(home, definition.paths);
    let awayValue = pickStat(away, definition.paths);

    if (definition.zeroIfMissing) {
      if (homeValue === null && awayValue === null) {
        homeValue = 0;
        awayValue = 0;
      } else {
        homeValue = homeValue ?? 0;
        awayValue = awayValue ?? 0;
      }
      if (homeValue === 0 && awayValue === 0) continue;
    }

    if (homeValue === null || awayValue === null) continue;
    rows.push({
      key: definition.key,
      label: definition.label,
      home: homeValue,
      away: awayValue,
      ...(definition.decimals !== undefined ? { decimals: definition.decimals } : {}),
      ...(definition.suffix ? { suffix: definition.suffix } : {})
    });
  }
  return rows;
}

function parseTeamGoals(team) {
  const goals = [];
  for (const action of team?.actions ?? []) {
    if (action.actionType === 'card') continue;
    const details = (action.actions ?? []).filter((detail) =>
      /goal|penalty/i.test(detail?.typeLabel?.value ?? '')
    );
    if (action.actionType !== 'goal' && details.length === 0) continue;

    const goalDetails =
      details.length > 0 ? details : [{ typeLabel: { value: 'Goal' }, timeLabel: { value: '' } }];
    for (const detail of goalDetails) {
      goals.push({
        player: action.playerName ?? 'Unknown player',
        time: detail.timeLabel?.value ?? '',
        type: detail.typeLabel?.value ?? 'Goal'
      });
    }
  }
  return goals;
}

function toOptionalNumber(value) {
  const number = Number(value);
  return Number.isFinite(number) ? number : null;
}

function parseMatchPage(html, topicId) {
  const initial = extractInitialData(html);
  const data = initial?.data ?? {};
  const headerKey = getKeyStartingWith(data, 'live-header');
  const event = (headerKey ? data[headerKey]?.data?.sportDataEvent : null) ?? {};

  let statsData = null;
  for (const key of Object.keys(data)) {
    if (!key.startsWith('match-stats')) continue;
    const candidate = data[key]?.data;
    if (candidate && typeof candidate === 'object' && candidate.homeTeam && candidate.awayTeam) {
      statsData = candidate;
      break;
    }
  }

  const attendanceValue =
    event.attendance && typeof event.attendance === 'object'
      ? event.attendance.value
      : event.attendance;
  const attendance = toOptionalNumber(attendanceValue);
  const halfHome = toOptionalNumber(event.home?.runningScores?.halftime);
  const halfAway = toOptionalNumber(event.away?.runningScores?.halftime);

  return {
    topicId,
    attendance: attendance !== null && attendance > 0 ? attendance : null,
    venue: event.venue?.name ?? event.venue?.shortName ?? null,
    status: event.status ?? statsData?.eventStatus ?? null,
    halfTime:
      halfHome !== null && halfAway !== null ? { home: halfHome, away: halfAway } : null,
    goals: {
      home: parseTeamGoals(event.home),
      away: parseTeamGoals(event.away)
    },
    stats: buildMatchStats(statsData)
  };
}

export async function getMatchDetails(topicId, { fresh = false } = {}) {
  const id = String(topicId ?? '').trim();
  if (!/^[a-z0-9]{6,24}$/i.test(id)) throw matchHttpError('Invalid match id', 400);

  const cached = matchDetailsCache.get(id);
  if (
    cached &&
    cached.expiresAt > Date.now() &&
    !(fresh && isLiveEvent({ status: cached.data.status }))
  ) {
    return cached.data;
  }

  const pending = pendingMatchDetails.get(id);
  if (pending && !fresh) return pending;

  const promise = (async () => {
    const url = `https://www.bbc.co.uk/sport/football/live/${id}`;
    const response = await fetch(url, {
      headers: {
        'user-agent': USER_AGENT,
        accept: 'text/html,application/xhtml+xml',
        'accept-language': 'en-GB,en;q=0.9'
      },
      signal: AbortSignal.timeout(MATCH_REQUEST_TIMEOUT_MS)
    });
    if (!response.ok) {
      const statusCode = response.status === 404 ? 404 : 502;
      throw matchHttpError(`BBC match page returned ${response.status}`, statusCode);
    }

    const data = parseMatchPage(await response.text(), id);
    const ttl = isLiveEvent({ status: data.status })
      ? LIVE_MATCH_DETAILS_TTL_MS
      : MATCH_DETAILS_TTL_MS;
    matchDetailsCache.set(id, { data, expiresAt: Date.now() + ttl });
    return data;
  })().finally(() => {
    if (pendingMatchDetails.get(id) === promise) pendingMatchDetails.delete(id);
  });

  pendingMatchDetails.set(id, promise);
  return promise;
}

/* ---------- Public API ---------- */

export async function getChampionshipLiveData() {
  if (responseCache && responseCache.expiresAt > Date.now()) return responseCache.data;
  if (pendingResponse) return pendingResponse;

  pendingResponse = (async () => {
    const now = new Date();
    const year = now.getUTCFullYear();
    const monthIndex = now.getUTCMonth();
    const seasonStartYear = monthIndex >= 7 ? year : year - 1;
    const currentMonthKey = monthKeyAdd(year, monthIndex, 0);

    const resultMonths = [];
    let cursor = Date.UTC(seasonStartYear, 7, 1);
    const currentMonthDate = Date.UTC(year, monthIndex, 1);
    while (cursor <= currentMonthDate && resultMonths.length < 12) {
      const date = new Date(cursor);
      resultMonths.push(monthKeyAdd(date.getUTCFullYear(), date.getUTCMonth(), 0));
      cursor = Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 1);
    }

    const fixtureMonths = [];
    let fixtureCursor = Date.UTC(year, monthIndex, 1);
    const seasonEndDate = Date.UTC(seasonStartYear + 1, 4, 1);
    while (fixtureCursor <= seasonEndDate && fixtureMonths.length < 12) {
      const date = new Date(fixtureCursor);
      fixtureMonths.push(monthKeyAdd(date.getUTCFullYear(), date.getUTCMonth(), 0));
      fixtureCursor = Date.UTC(date.getUTCFullYear(), date.getUTCMonth() + 1, 1);
    }
    if (fixtureMonths.length === 0) fixtureMonths.push(currentMonthKey);

    const attendancePromise = fetchAttendanceSummary().catch((error) => {
      console.warn('[championship-live] Attendance summary unavailable:', error?.message ?? error);
      return attendanceLastKnown;
    });

    const tablePromise = fetchPage(TABLE_URL, LIVE_TTL_MS).then(parseTablePage);
    const scorersPromise = fetchPage(TOP_SCORERS_URL, LIVE_TTL_MS).then(parseTopScorersPage);

    const fixturePromises = fixtureMonths.map((monthKey) => {
      const ttl = monthKey === currentMonthKey ? LIVE_TTL_MS : FIXTURES_FUTURE_TTL_MS;
      return fetchPage(scoresUrl(monthKey, 'fixtures'), ttl, { allowMissing: true }).then(parseScoresPage);
    });

    const resultPromises = resultMonths.map((monthKey) => {
      const ttl = monthKey === currentMonthKey ? LIVE_TTL_MS : RESULTS_HISTORY_TTL_MS;
      return fetchPage(scoresUrl(monthKey, 'results'), ttl, { allowMissing: true }).then(parseScoresPage);
    });

    const [table, rawScorers, attendance, ...scorePages] = await Promise.all([
      tablePromise,
      scorersPromise,
      attendancePromise,
      ...fixturePromises,
      ...resultPromises
    ]);

    const fixtureEvents = scorePages.slice(0, fixtureMonths.length).flat();
    const resultEvents = scorePages.slice(fixtureMonths.length).flat();
    const data = buildLiveData(table, rawScorers, resultEvents, fixtureEvents, now, attendance);

    responseCache = { data, expiresAt: Date.now() + RESPONSE_TTL_MS };
    return data;
  })().finally(() => {
    pendingResponse = null;
  });

  return pendingResponse;
}

export function clearChampionshipLiveCache() {
  pageCache.clear();
  matchDetailsCache.clear();
  responseCache = null;
  attendanceCache = null;
  attendanceLastKnown = null;
}

function sendJson(res, statusCode, payload) {
  const body = JSON.stringify(payload);
  res.statusCode = statusCode;
  res.setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.setHeader('Content-Length', new TextEncoder().encode(body).byteLength);
  res.end(body);
}

export function createLiveChampionshipHandler() {
  return async function championshipLiveHandler(req, res) {
    if (req.method !== 'GET') {
      res.setHeader('Allow', 'GET');
      sendJson(res, 405, { error: 'Method not allowed' });
      return;
    }

    const rawUrl = String(req.url ?? '/');
    const [pathname, query = ''] = rawUrl.split('?');

    if (pathname.startsWith('/match/')) {
      let topicId;
      try {
        topicId = decodeURIComponent(pathname.slice('/match/'.length));
      } catch {
        sendJson(res, 400, { error: 'Invalid match id' });
        return;
      }

      try {
        const fresh = new URLSearchParams(query).get('fresh') === '1';
        const details = await getMatchDetails(topicId, { fresh });
        sendJson(res, 200, details);
      } catch (error) {
        const statusCode = Number(error?.statusCode) || 502;
        if (statusCode >= 500) {
          console.error('[championship-live] Failed to load match details:', error);
        }
        sendJson(res, statusCode, {
          error:
            statusCode === 400
              ? 'Invalid match id'
              : statusCode === 404
                ? 'Match details are not available for this match.'
                : 'Match details are unavailable right now.'
        });
      }
      return;
    }

    if (pathname !== '/' && pathname !== '') {
      sendJson(res, 404, { error: 'Not found' });
      return;
    }

    try {
      const data = await getChampionshipLiveData();
      sendJson(res, 200, data);
    } catch (error) {
      console.error('[championship-live] Failed to load BBC Sport data:', error);
      sendJson(res, 502, { error: 'Live data is unavailable right now.' });
    }
  };
}

export function liveChampionshipPlugin() {
  const handler = createLiveChampionshipHandler();
  return {
    name: 'championship-live-data',
    configureServer(server) {
      server.middlewares.use('/api/championship', handler);
    },
    configurePreviewServer(server) {
      server.middlewares.use('/api/championship', handler);
    }
  };
}
