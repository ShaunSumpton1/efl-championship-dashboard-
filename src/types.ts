export type FormResult = 'W' | 'D' | 'L';
export type TeamStatus = 'auto' | 'semi' | 'quarter' | 'relegated' | 'mid';

export interface SplitStats {
  rank: number;
  played: number;
  won: number;
  drawn: number;
  lost: number;
  gf: number;
  ga: number;
  gd: number;
  points: number;
}

export interface NextFixture {
  opponentId: string;
  venue: 'home' | 'away';
  date: string;
  shortDate: string;
  time: string;
  matchday: number;
}

export interface TopScorer {
  rank: number;
  player: string;
  teamId: string;
  teamName: string;
  goals: number;
}

export interface Team {
  id: string;
  name: string;
  shortName: string;
  abbr: string;
  color: string;
  colorAlt: string;
  venue: string;
  crest: string;
  rank: number;
  rankPrevious: number;
  status: TeamStatus;
  played: number;
  won: number;
  drawn: number;
  lost: number;
  gf: number;
  ga: number;
  gd: number;
  points: number;
  form6: FormResult[];
  form: FormResult[];
  formPoints: number;
  home: SplitStats;
  away: SplitStats;
  cleanSheets: number;
  nextFixture: NextFixture | null;
  topScorer: TopScorer | null;
}

export interface Fixture {
  id: string;
  topicId?: string | null;
  matchday: number;
  date: string;
  shortDate: string;
  time: string;
  homeId: string;
  awayId: string;
  venue: string;
}

export interface MatchResult {
  id: string;
  topicId?: string | null;
  matchday: number;
  date: string;
  homeId: string;
  awayId: string;
  homeGoals: number;
  awayGoals: number;
}

export interface LiveMatch {
  id: string;
  topicId?: string | null;
  matchday: number;
  date: string;
  shortDate: string;
  time: string;
  homeId: string;
  awayId: string;
  homeGoals: number;
  awayGoals: number;
  minute: string;
  venue: string;
}

export interface MatchStatLine {
  key: string;
  label: string;
  home: number;
  away: number;
  decimals?: number;
  suffix?: string;
}

export interface MatchGoal {
  player: string;
  time: string;
  type: string;
}

export interface MatchDetails {
  topicId: string;
  attendance: number | null;
  venue: string | null;
  status: string | null;
  halfTime: { home: number; away: number } | null;
  goals: { home: MatchGoal[]; away: MatchGoal[] };
  stats: MatchStatLine[];
}

export interface Deduction {
  teamId: string;
  teamName: string;
  points: number;
}

export interface Meta {
  competition: string;
  season: string;
  seasonLabel: string;
  updatedAt: string;
  lastUpdatedAt: string | null;
  live: boolean;
  deductions: Deduction[];
  dataThrough: string;
  matchday: number;
  totalMatchdays: number;
  matchesPlayed: number;
  goalsScored: number;
  averageAttendance: number;
  averageAttendanceGames?: number | null;
  totalClubs: number;
  topScorer: { name: string; teamId: string; teamName: string; goals: number };
  biggestWin: { headline: string; date: string };
  highestScoring: { headline: string; date: string };
  bestAttack: { teamId: string; value: number };
  bestDefence: { teamId: string; value: number };
  mostCleanSheets: { teamId: string; value: number };
  sources: string[];
}

export interface ChampionshipData {
  meta: Meta;
  teams: Team[];
  topScorers: TopScorer[];
  fixtures: Fixture[];
  liveMatches?: LiveMatch[];
  remainingFixtures?: Fixture[];
  results: MatchResult[];
}
