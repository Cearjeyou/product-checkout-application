import { useId, type ComponentProps } from 'react';
import FieldShell from './FieldShell.tsx';

interface SelectFieldProps extends Omit<ComponentProps<'select'>, 'id'> {
  label: string;
  error?: string;
}

function SelectField({ label, error, className, ...props }: SelectFieldProps) {
  const id = useId();

  return (
    <FieldShell id={id} label={label} error={error} className={className}>
      <select
        {...props}
        id={id}
        aria-invalid={error ? true : undefined}
        aria-describedby={error ? `${id}-error` : undefined}
        className="min-h-control w-full min-w-0 border border-muted bg-surface px-3 text-base text-ink disabled:cursor-not-allowed disabled:opacity-60 aria-invalid:border-danger"
      />
    </FieldShell>
  );
}

export default SelectField;
