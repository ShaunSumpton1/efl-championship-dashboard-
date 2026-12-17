import { useCallback, useEffect, useMemo, useState } from 'react';
import rawData from './data/championship.json';
import type { ChampionshipData, Team } from './types';
import { NAV_ITEMS, type SectionId } from './navigation';
import { useLiveChampionship } from './hooks/useLiveChampionship';
import { Header } from './components/Header';
import { Hero } from './components/Hero';
import { StatStrip } from './components/StatStrip';
import { SectionHead } from './components/SectionHead';
import { LeagueTable } from './components/LeagueTable';
import { NextUp } from './components/NextUp';
import { FormGuide } from './components/FormGuide';
import { RaceSnapshot } from './components/RaceSnapshot';
import { SeasonProjection } from './components/SeasonProjection';
import { MatchCentre } from './components/MatchCentre';
import { StatsSection } from './components/StatsSection';
import { Footer } from './components/Footer';
import { TeamDrawer } from './components/TeamDrawer';

const SNAPSHOT = rawData as unknown as ChampionshipData;

function tableNote(teams: Team[]): string {
  const [leader, second] = teams;
  if (!leader || !second) return 'Select any club to open its full season profile.';

  const gap = leader.points - second.points;
  if (gap === 0) {
    return leader.gd === second.gd
      ? `${leader.shortName} and ${second.shortName} are level on points and goal difference. Select any club to open its full season profile.`
      : `${leader.shortName} lead ${second.shortName} on goal difference. Select any club to open its full season profile.`;
  }
  return `${leader.shortName} lead ${second.shortName} by ${gap} ${
    gap === 1 ? 'point' : 'points'
  }. Select any club to open its full season profile.`;
}

export default function App() {
  const { data, status, lastUpdatedAt, isRefreshing, refresh } = useLiveChampionship(SNAPSHOT);
  const { meta, teams, fixtures, results, topScorers } = data;
  const teamsById = useMemo(
    () => Object.fromEntries(teams.map((team) => [team.id, team])) as Record<string, Team>,
    [teams]
  );

  const [activeSection, setActiveSection] = useState<SectionId>('overview');
  const [selectedTeamId, setSelectedTeamId] = useState<string | null>(null);

  useEffect(() => {
    const updateActive = () => {
      let current: SectionId = 'overview';
      for (const item of NAV_ITEMS) {
        const element = document.getElementById(item.id);
        if (element && element.getBoundingClientRect().top <= 150) current = item.id;
      }
      if (window.innerHeight + window.scrollY >= document.documentElement.scrollHeight - 8) {
        current = 'stats';
      }
      setActiveSection(current);
    };

    updateActive();
    window.addEventListener('scroll', updateActive, { passive: true });
    window.addEventListener('resize', updateActive);
    return () => {
      window.removeEventListener('scroll', updateActive);
      window.removeEventListener('resize', updateActive);
    };
  }, []);

  const scrollToSection = useCallback((id: SectionId) => {
    setActiveSection(id);
    const reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const behavior: ScrollBehavior = reduceMotion ? 'auto' : 'smooth';

    if (id === 'overview') {
      window.scrollTo({ top: 0, behavior });
      return;
    }

    document.getElementById(id)?.scrollIntoView({ behavior, block: 'start' });
  }, []);

  const openTeam = useCallback((id: string) => {
    setSelectedTeamId(id);
  }, []);

  const closeTeam = useCallback(() => {
    setSelectedTeamId(null);
  }, []);

  const viewTableFromDrawer = useCallback(() => {
    setSelectedTeamId(null);
    window.setTimeout(() => scrollToSection('table'), 60);
  }, [scrollToSection]);

  const selectedTeam = selectedTeamId ? teamsById[selectedTeamId] : null;
  const selectedOpponent =
    selectedTeam?.nextFixture ? teamsById[selectedTeam.nextFixture.opponentId] : null;

  return (
    <div className="app">
      <Header
        active={activeSection}
        onNavigate={scrollToSection}
        status={status}
        lastUpdatedAt={lastUpdatedAt}
        isRefreshing={isRefreshing}
        onRefresh={refresh}
      />

      <main>
        <section id="overview" className="overview section-anchor">
          <Hero
            teams={teams}
            meta={meta}
            onNavigate={scrollToSection}
            onOpenTeam={openTeam}
          />
          <StatStrip data={data} />
        </section>

        <section id="table" className="section section-anchor">
          <div className="container">
            <SectionHead
              kicker={`Standings · ${meta.dataThrough}`}
              title="The league table"
              note={tableNote(teams)}
            />
            <div className="table-layout">
              <LeagueTable teams={teams} meta={meta} results={results} onOpenTeam={openTeam} />
              <aside className="table-aside" aria-label="Table highlights">
                <NextUp
                  fixtures={fixtures}
                  teamsById={teamsById}
                  onNavigate={scrollToSection}
                  onOpenTeam={openTeam}
                />
                <FormGuide teams={teams} onOpenTeam={openTeam} />
                <RaceSnapshot teams={teams} dataThrough={meta.dataThrough} />
              </aside>
            </div>
            {data.remainingFixtures && data.remainingFixtures.length > 0 && (
              <SeasonProjection
                teams={teams}
                remainingFixtures={data.remainingFixtures}
                onOpenTeam={openTeam}
              />
            )}
          </div>
        </section>

        <section id="matches" className="section section-anchor">
          <div className="container">
            <SectionHead
              kicker="Fixtures & results"
              title="Match centre"
              note="Live scores, the next three matchdays and results from earlier in the season."
            />
            <MatchCentre
              fixtures={fixtures}
              liveMatches={data.liveMatches ?? []}
              results={results}
              teamsById={teamsById}
            />
          </div>
        </section>

        <section id="stats" className="section section-anchor">
          <div className="container">
            <SectionHead
              kicker={`${meta.season} in numbers`}
              title="Season stats"
              note="The golden boot race, club leaders and the story of the season so far."
            />
            <StatsSection
              teams={teams}
              topScorers={topScorers}
              meta={meta}
              teamsById={teamsById}
              onOpenTeam={openTeam}
            />
          </div>
        </section>
      </main>

      <Footer meta={meta} status={status} lastUpdatedAt={lastUpdatedAt} />

      {selectedTeam && (
        <TeamDrawer
          team={selectedTeam}
          opponent={selectedOpponent}
          season={meta.season}
          deductions={meta.deductions}
          onClose={closeTeam}
          onViewTable={viewTableFromDrawer}
        />
      )}
    </div>
  );
}
