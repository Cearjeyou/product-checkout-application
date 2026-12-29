import type { ValueTransformer } from 'typeorm';

export const bigintTransformer: ValueTransformer = {
  from: (value: string): number => Number(value),
  to: (value: number): number => value,
};
