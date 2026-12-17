export type SectionId = 'overview' | 'table' | 'matches' | 'stats';

export const NAV_ITEMS: ReadonlyArray<{ id: SectionId; label: string }> = [
  { id: 'overview', label: 'Overview' },
  { id: 'table', label: 'Table' },
  { id: 'matches', label: 'Matches' },
  { id: 'stats', label: 'Stats' }
];
