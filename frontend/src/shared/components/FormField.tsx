import { useId, type ComponentProps, type ReactNode } from 'react';
import FieldShell from './FieldShell.tsx';

interface FormFieldProps extends Omit<ComponentProps<'input'>, 'id'> {
  label: string;
  error?: string;
  adornment?: ReactNode;
}

function FormField({
  label,
  error,
  adornment,
  className,
  ...props
}: FormFieldProps) {
  const id = useId();

  return (
    <FieldShell id={id} label={label} error={error} className={className}>
      <div className="relative">
        <input
          {...props}
          id={id}
          aria-invalid={error ? true : undefined}
          aria-describedby={error ? `${id}-error` : undefined}
          className={`min-h-control w-full min-w-0 border border-muted bg-surface px-3 text-base text-ink aria-invalid:border-danger ${adornment ? 'pr-16' : ''}`}
        />
        {adornment && (
          <div className="pointer-events-none absolute inset-y-0 right-3 grid place-items-center">
            {adornment}
          </div>
        )}
      </div>
    </FieldShell>
  );
}

export default FormField;
