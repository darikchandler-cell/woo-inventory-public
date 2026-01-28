export type SortDirection = 'asc' | 'desc';
export type SortValue = string | number | boolean | Date | null | undefined;

const normalizeSortValue = (value: SortValue): string | number => {
  if (value === null || value === undefined) return '';
  if (value instanceof Date) return value.getTime();
  if (typeof value === 'boolean') return value ? 1 : 0;
  if (typeof value === 'number') return value;
  return value.toString().toLowerCase();
};

export const compareSortValues = (a: SortValue, b: SortValue, direction: SortDirection) => {
  const aValue = normalizeSortValue(a);
  const bValue = normalizeSortValue(b);

  if (aValue < bValue) return direction === 'asc' ? -1 : 1;
  if (aValue > bValue) return direction === 'asc' ? 1 : -1;
  return 0;
};

export const sortRows = <T>(rows: T[], getValue: (row: T) => SortValue, direction: SortDirection) => {
  return [...rows].sort((a, b) => compareSortValues(getValue(a), getValue(b), direction));
};
