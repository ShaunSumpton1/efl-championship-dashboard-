import type { FormResult } from '../types';

const LABELS: Record<FormResult, string> = {
  W: 'Win',
  D: 'Draw',
  L: 'Loss'
};

interface FormPillsProps {
  form: FormResult[];
  size?: 'sm' | 'md' | 'lg';
}

export function FormPills({ form, size = 'sm' }: FormPillsProps) {
  const description = form.map((result) => LABELS[result]).join(', ');
  return (
    <span
      className={`form-pills form-pills--${size}`}
      role="img"
      aria-label={`Form, oldest to newest: ${description}`}
    >
      {form.map((result, index) => (
        <span
          key={`${result}-${index}`}
          className={`form-pill form-pill--${result.toLowerCase()}`}
          title={LABELS[result]}
          aria-hidden="true"
        >
          {result}
        </span>
      ))}
    </span>
  );
}
