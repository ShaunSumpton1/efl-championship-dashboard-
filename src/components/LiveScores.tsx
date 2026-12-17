import { ChevronRight } from 'lucide-react';
import type { LiveMatch, Team } from '../types';
import { Crest } from './Crest';

interface LiveScoresProps {
  liveMatches: LiveMatch[];
  teamsById: Record<string, Team>;
  onSelectMatch: (match: LiveMatch) => void;
}

export function LiveScores({ liveMatches, teamsById, onSelectMatch }: LiveScoresProps) {
  if (liveMatches.length === 0) return null;

  const matchdays = [...new Set(liveMatches.map((match) => match.matchday))]
    .sort((a, b) => a - b)
    .join(', ');
  const count = liveMatches.length;

  return (
    <section className="card live-card" aria-labelledby="live-scores-title">
      <div className="card-head live-card__head">
        <div>
          <span className="live-card__eyebrow">
            <span className="live-pulse" aria-hidden="true" />
            Live now
          </span>
          <h3 id="live-scores-title">Live scores</h3>
          <p>
            Matchday {matchdays} · {count} {count === 1 ? 'match' : 'matches'} in progress · UK
            time
          </p>
        </div>
        <span className="live-card__tag">{count} live</span>
      </div>

      <ul className="live-card__list" aria-label="Matches in progress">
        {liveMatches.map((match) => {
          const home = teamsById[match.homeId];
          const away = teamsById[match.awayId];
          if (!home || !away) return null;

          return (
            <li className="live-score__item" key={match.id}>
              <button
                type="button"
                className="live-score"
                onClick={() => onSelectMatch(match)}
                aria-label={`Live match details: ${home.name} ${match.homeGoals}, ${away.name} ${match.awayGoals}, ${match.minute}`}
              >
                <span className="live-score__clock">
                  <strong title={match.minute}>{match.minute}</strong>
                  <small>
                    <span className="live-pulse" aria-hidden="true" />
                    Live
                  </small>
                </span>

                <span className="live-team live-team--home">
                  <span className="live-team__full">{home.name}</span>
                  <span className="live-team__short">{home.shortName}</span>
                  <Crest team={home} size={25} />
                </span>

                <span className="live-score__score" aria-hidden="true">
                  <span>{match.homeGoals}</span>
                  <i>–</i>
                  <span>{match.awayGoals}</span>
                </span>

                <span className="live-team live-team--away">
                  <Crest team={away} size={25} />
                  <span className="live-team__full">{away.name}</span>
                  <span className="live-team__short">{away.shortName}</span>
                </span>

                <ChevronRight size={14} className="live-score__arrow" aria-hidden="true" />
              </button>
            </li>
          );
        })}
      </ul>

      <div className="live-card__foot">
        Live scores from BBC Sport. Select a match for goals and stats. Scores update
        automatically while matches are in progress.
      </div>
    </section>
  );
}
