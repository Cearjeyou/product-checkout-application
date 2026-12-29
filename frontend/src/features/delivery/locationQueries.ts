import { queryOptions } from '@tanstack/react-query';
import { getFromApi } from '@/shared/api/apiClient.ts';

export interface Location {
  id: string;
  name: string;
}

export interface LocationList {
  data: Location[];
}

export const departmentsQuery = queryOptions({
  queryKey: ['departments'],
  queryFn: ({ signal }) => getFromApi<LocationList>('/departments', signal),
  staleTime: Infinity,
});

export function citiesQuery(departmentId: string) {
  return queryOptions({
    queryKey: ['departments', departmentId, 'cities'],
    queryFn: ({ signal }) =>
      getFromApi<LocationList>(
        `/departments/${encodeURIComponent(departmentId)}/cities`,
        signal,
      ),
    enabled: departmentId !== '',
    staleTime: Infinity,
  });
}
