import type { UseQueryResult } from '@tanstack/react-query';
import type { ComponentProps } from 'react';
import SelectField from '@/shared/components/SelectField.tsx';
import type { LocationList } from './locationQueries.ts';

interface LocationFieldProps extends ComponentProps<typeof SelectField> {
  query: UseQueryResult<LocationList>;
  loadError: string;
}

function LocationField({ query, loadError, ...props }: LocationFieldProps) {
  const { data, isLoading, isLoadingError, refetch } = query;

  return (
    <div className="grid gap-1">
      <SelectField {...props} disabled={!data}>
        <option value="" disabled>
          {isLoading ? 'Cargando…' : 'Elige…'}
        </option>
        {data?.data.map((location) => (
          <option key={location.id} value={location.id}>
            {location.name}
          </option>
        ))}
      </SelectField>
      {isLoadingError && (
        <p role="alert" className="text-sm text-danger">
          {loadError}{' '}
          <button
            type="button"
            onClick={() => void refetch()}
            className="cursor-pointer underline underline-offset-4"
          >
            Reintentar
          </button>
        </p>
      )}
    </div>
  );
}

export default LocationField;
