import React from 'react';
import type { SortDirection } from '../../utils/sort';

type Align = 'left' | 'center' | 'right';

type SortableHeaderProps<T extends string> = {
  label: React.ReactNode;
  sortKey: T;
  activeSortKey?: T;
  sortDirection?: SortDirection;
  onSort?: (key: T) => void;
  align?: Align;
  className?: string;
  title?: string;
  isSortable?: boolean;
};

export function SortableHeader<T extends string>({
  label,
  sortKey,
  activeSortKey,
  sortDirection = 'asc',
  onSort,
  align = 'left',
  className,
  title,
  isSortable = true
}: SortableHeaderProps<T>) {
  const isActive = isSortable && activeSortKey === sortKey;

  const classes = ['table-header'];
  if (isSortable) classes.push('table-header--sortable');
  if (isActive) classes.push('table-header--active');
  if (align === 'right') classes.push('table-header--align-right');
  if (align === 'center') classes.push('table-header--align-center');
  if (className) classes.push(className);

  return (
    <th
      className={classes.join(' ')}
      title={title}
    >
      {isSortable ? (
        <button type="button" className="table-header-button" onClick={onSort ? () => onSort(sortKey) : undefined}>
          <span className="table-header-content">
            <span className="table-header-label">{label}</span>
            <span className={`table-sort-indicator${isActive ? ' is-active' : ''}`}>
              {isActive ? (sortDirection === 'asc' ? '↑' : '↓') : '↑'}
            </span>
          </span>
        </button>
      ) : (
        <span className="table-header-content">
          <span className="table-header-label">{label}</span>
        </span>
      )}
    </th>
  );
}
