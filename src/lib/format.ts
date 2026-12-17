import type { Deduction, TeamStatus } from '../types';

export function ordinal(n: number): string {
  const rem100 = n % 100;
  if (rem100 >= 11 && rem100 <= 13) return `${n}th`;
  switch (n % 10) {
    case 1:
      return `${n}st`;
    case 2:
      return `${n}nd`;
    case 3:
      return `${n}rd`;
    default:
      return `${n}th`;
  }
}

export function formatGd(gd: number): string {
  if (gd > 0) return `+${gd}`;
  if (gd < 0) return `−${Math.abs(gd)}`;
  return '0';
}

export function formatDateHeading(dateStr: string): string {
  const date = new Date(`${dateStr}T12:00:00Z`);
  return new Intl.DateTimeFormat('en-GB', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
    timeZone: 'UTC'
  }).format(date);
}

export function formatMonthHeading(dateStr: string): string {
  const date = new Date(`${dateStr}T12:00:00Z`);
  return new Intl.DateTimeFormat('en-GB', {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    timeZone: 'UTC'
  }).format(date);
}

export function shortUpdatedLabel(updatedAt: string): string {
  const [day, month] = updatedAt.split(' ');
  return `${day} ${(month ?? '').slice(0, 3)}`;
}

export function formatUpdatedClock(isoDate: string): string {
  return new Intl.DateTimeFormat('en-GB', {
    hour: '2-digit',
    minute: '2-digit'
  }).format(new Date(isoDate));
}

export function formatFullUpdated(isoDate: string): string {
  const date = new Date(isoDate);
  const day = new Intl.DateTimeFormat('en-GB', {
    day: 'numeric',
    month: 'long',
    year: 'numeric'
  }).format(date);
  return `${day} at ${formatUpdatedClock(isoDate)}`;
}

export function formatMatchdayDates(dates: string[]): string {
  const sorted = [...new Set(dates)].sort();
  if (sorted.length === 0) return '';

  const dayMonth = (dateStr: string) =>
    new Intl.DateTimeFormat('en-GB', {
      day: 'numeric',
      month: 'short',
      timeZone: 'UTC'
    }).format(new Date(`${dateStr}T12:00:00Z`));

  if (sorted.length === 1) return dayMonth(sorted[0]);

  const first = sorted[0];
  const last = sorted[sorted.length - 1];
  const [firstYear, firstMonth, firstDay] = first.split('-');
  const [lastYear, lastMonth] = last.split('-');

  if (firstYear === lastYear && firstMonth === lastMonth) {
    return `${Number(firstDay)}–${dayMonth(last)}`;
  }
  return `${dayMonth(first)}–${dayMonth(last)}`;
}

export function deductionShortNote(deductions: Deduction[]): string {
  if (deductions.length === 0) return '';
  if (deductions.length === 1) {
    const [deduction] = deductions;
    return `${deduction.teamName} deducted ${deduction.points} ${
      deduction.points === 1 ? 'point' : 'points'
    }`;
  }
  return `${deductions.map((item) => `${item.teamName} (${item.points} pts)`).join(', ')} deducted`;
}

export function deductionHint(deductions: Deduction[]): string {
  if (deductions.length === 0) return 'Rank in the home or away table.';
  if (deductions.length === 1) {
    const [deduction] = deductions;
    return `Rank in the home or away table. ${deduction.teamName}’s ${deduction.points}-point deduction is applied to the overall and home tables.`;
  }
  const list = deductions.map((item) => `${item.teamName} (${item.points})`).join(', ');
  return `Rank in the home or away table. Point deductions for ${list} are applied to the overall and home tables.`;
}

export function readableTextColor(hex: string): string {
  const raw = hex.replace('#', '');
  const full = raw.length === 3 ? raw.split('').map((c) => c + c).join('') : raw;
  const r = parseInt(full.slice(0, 2), 16);
  const g = parseInt(full.slice(2, 4), 16);
  const b = parseInt(full.slice(4, 6), 16);
  const linear = (channel: number) => {
    const value = channel / 255;
    return value <= 0.04045 ? value / 12.92 : Math.pow((value + 0.055) / 1.055, 2.4);
  };
  const luminance = 0.2126 * linear(r) + 0.7152 * linear(g) + 0.0722 * linear(b);
  const whiteContrast = 1.05 / (luminance + 0.05);
  const inkLuminance = 0.0116;
  const inkContrast = (luminance + 0.05) / (inkLuminance + 0.05);
  return whiteContrast >= inkContrast ? '#FFFFFF' : '#0C1E16';
}

export function statusLabel(status: TeamStatus): string {
  switch (status) {
    case 'auto':
      return 'Automatic promotion';
    case 'semi':
      return 'Play-off semi-finals';
    case 'quarter':
      return 'Play-off quarter-finals';
    case 'relegated':
      return 'Relegation zone';
    default:
      return 'Mid-table';
  }
}
