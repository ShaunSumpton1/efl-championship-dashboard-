import type { Team } from '../types';

interface CrestProps {
  team: Team;
  size?: number;
  className?: string;
}

export function Crest({ team, size = 24, className = '' }: CrestProps) {
  return (
    <img
      src={team.crest}
      alt=""
      width={size}
      height={size}
      className={`crest ${className}`.trim()}
      style={{ width: size, height: size }}
      draggable={false}
    />
  );
}
