import { readFileSync, writeFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const source = `${root}src/data/championship.json`;
const target = `${root}src/data/headToHead.json`;
const USER_AGENT =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

const SEASONS = [
  '0607',
  '0708',
  '0809',
  '0910',
  '1011',
  '1112',
  '1213',
  '1314',
  '1415',
  '1516',
  '1617',
  '1718',
  '1819',
  '1920',
  '2021',
  '2122',
  '2223',
  '2324',
  '2425',
  '2526'
];
const DIVISIONS = ['E0', 'E1', 'E2', 'E3'];

// football-data.co.uk team names mapped to the dashboard club ids.
const TEAM_IDS = {
  Birmingham: 'birmingham-city',
  Blackburn: 'blackburn-rovers',
  Bolton: 'bolton-wanderers',
  'Bristol City': 'bristol-city',
  Burnley: 'burnley',
  Cardiff: 'cardiff-city',
  Charlton: 'charlton-athletic',
  Derby: 'derby-county',
  Lincoln: 'lincoln-city',
  Middlesbrough: 'middlesbrough',
  Millwall: 'millwall',
  Norwich: 'norwich-city',
  Portsmouth: 'portsmouth',
  Preston: 'preston-north-end',
  QPR: 'queens-park-rangers',
  'Sheffield United': 'sheffield-united',
  Southampton: 'southampton',
  Stoke: 'stoke-city',
  Swansea: 'swansea-city',
  Watford: 'watford',
  'West Brom': 'west-bromwich-albion',
  'West Ham': 'west-ham-united',
  Wolves: 'wolverhampton-wanderers',
  Wrexham: 'wrexham'
};

function seasonLabel(code) {
  const start = 2000 + Number(code.slice(0, 2));
  return `${start}/${String((start + 1) % 100).padStart(2, '0')}`;
}

function toIsoDate(raw) {
  const parts = String(raw ?? '').trim().split('/').map(Number);
  if (parts.length !== 3 || parts.some((value) => !Number.isFinite(value))) return null;
  const [day, month, rawYear] = parts;
  const year = rawYear < 100 ? (rawYear >= 90 ? 1900 + rawYear : 2000 + rawYear) : rawYear;
  const date = new Date(Date.UTC(year, month - 1, day));
  if (Number.isNaN(date.getTime())) return null;
  return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`;
}

async function fetchCsv(season, division) {
  const url = `https://www.football-data.co.uk/mmz4281/${season}/${division}.csv`;
  const response = await fetch(url, {
    headers: { 'user-agent': USER_AGENT },
    signal: AbortSignal.timeout(20_000)
  });
  if (!response.ok) throw new Error(`Could not load ${url} (${response.status})`);
  return response.text();
}

const championship = JSON.parse(readFileSync(source, 'utf8'));
const teamIds = championship.teams.map((team) => team.id);
const teamIndex = new Map(teamIds.map((id, index) => [id, index]));

const downloads = await Promise.all(
  SEASONS.flatMap((season) =>
    DIVISIONS.map(async (division) => ({ season, division, csv: await fetchCsv(season, division) }))
  )
);

const pairMeetings = new Map();
for (const { season, csv } of downloads) {
  const lines = csv.trim().split(/\r?\n/);
  const header = lines[0].split(',').map((value) => value.trim());
  const index = (name) => header.indexOf(name);
  const homeCol = index('HomeTeam');
  const awayCol = index('AwayTeam');
  const homeGoalsCol = index('FTHG');
  const awayGoalsCol = index('FTAG');
  const dateCol = index('Date');
  if ([homeCol, awayCol, homeGoalsCol, awayGoalsCol, dateCol].some((value) => value < 0)) continue;

  const seasonIdx = SEASONS.indexOf(season);
  for (const line of lines.slice(1)) {
    const cells = line.split(',');
    const homeId = TEAM_IDS[cells[homeCol]?.trim()];
    const awayId = TEAM_IDS[cells[awayCol]?.trim()];
    const homeGoals = Number(cells[homeGoalsCol]);
    const awayGoals = Number(cells[awayGoalsCol]);
    const date = toIsoDate(cells[dateCol]);
    if (!homeId || !awayId || homeId === awayId || !date) continue;
    if (!Number.isInteger(homeGoals) || !Number.isInteger(awayGoals)) continue;

    const key = [homeId, awayId].sort().join('|');
    const meetings = pairMeetings.get(key) ?? [];
    meetings.push([
      date,
      seasonIdx,
      teamIndex.get(homeId),
      teamIndex.get(awayId),
      homeGoals,
      awayGoals
    ]);
    pairMeetings.set(key, meetings);
  }
}

const sortedMeetings = {};
for (const key of [...pairMeetings.keys()].sort()) {
  sortedMeetings[key] = pairMeetings.get(key).sort((a, b) => a[0].localeCompare(b[0]));
}

const output = {
  fromSeason: seasonLabel(SEASONS[0]),
  throughSeason: seasonLabel(SEASONS[SEASONS.length - 1]),
  sources: ['Football Data'],
  seasons: SEASONS.map(seasonLabel),
  teams: teamIds,
  meetings: sortedMeetings
};

writeFileSync(target, `${JSON.stringify(output)}\n`);
const total = Object.values(sortedMeetings).reduce((sum, meetings) => sum + meetings.length, 0);
console.log(
  `Wrote ${target}: ${Object.keys(sortedMeetings).length} pairs, ${total} league meetings (${output.fromSeason} to ${output.throughSeason})`
);
