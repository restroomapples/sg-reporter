import React from 'react';
import { useState, useMemo } from 'react';
import {
  useReactTable,
  getCoreRowModel,
  getSortedRowModel,
  getGroupedRowModel,
  getExpandedRowModel,
  flexRender,
} from '@tanstack/react-table';
import * as Popover from '@radix-ui/react-popover';
import * as Checkbox from '@radix-ui/react-checkbox';
import { CheckIcon, XIcon } from '../QueryBuilder/Icons.jsx';

function ColumnSelector({ columns, visibleColumns, onToggle, onSelectAll, onClearAll }) {
  return (
    <Popover.Root>
      <Popover.Trigger className="px-3 py-1.5 text-sm bg-white border border-gray-300 rounded-md hover:bg-gray-50">
        Columns ({visibleColumns.length}/{columns.length})
      </Popover.Trigger>

      <Popover.Portal>
        <Popover.Content 
          className="w-80 bg-white rounded-md shadow-lg border border-gray-200 p-4 z-50"
          sideOffset={5}
        >
          <div className="space-y-3">
            <div className="flex justify-between items-center pb-2 border-b">
              <span className="text-sm font-medium">Show Columns</span>
              <div className="flex gap-2">
                <button
                  onClick={onSelectAll}
                  className="text-xs text-blue-600 hover:text-blue-800"
                >
                  All
                </button>
                <button
                  onClick={onClearAll}
                  className="text-xs text-gray-600 hover:text-gray-800"
                >
                  Clear
                </button>
              </div>
            </div>

            <div className="max-h-80 overflow-y-auto space-y-2">
              {columns.map((col) => (
                <label
                  key={col.id}
                  className="flex items-center space-x-2 cursor-pointer hover:bg-gray-50 p-2 rounded"
                >
                  <Checkbox.Root
                    checked={visibleColumns.includes(col.id)}
                    onCheckedChange={() => onToggle(col.id)}
                    className="w-4 h-4 bg-white border border-gray-300 rounded flex items-center justify-center data-[state=checked]:bg-blue-600 data-[state=checked]:border-blue-600"
                  >
                    <Checkbox.Indicator>
                      <CheckIcon />
                    </Checkbox.Indicator>
                  </Checkbox.Root>
                  <div className="flex-1">
                    <div className="text-sm font-medium">{col.header}</div>
                    <div className="text-xs text-gray-500">{col.id}</div>
                  </div>
                </label>
              ))}
            </div>
          </div>

          <Popover.Close className="absolute top-2 right-2 inline-flex items-center justify-center w-6 h-6 rounded hover:bg-gray-100">
            <XIcon />
          </Popover.Close>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}

function GroupBySelector({ columns, groupBy, onToggle, onClear }) {
  return (
    <Popover.Root>
      <Popover.Trigger className="px-3 py-1.5 text-sm bg-white border border-gray-300 rounded-md hover:bg-gray-50">
        {groupBy.length === 0 ? 'Group By' : `Grouped by ${groupBy.length}`}
      </Popover.Trigger>

      <Popover.Portal>
        <Popover.Content 
          className="w-80 bg-white rounded-md shadow-lg border border-gray-200 p-4 z-50"
          sideOffset={5}
        >
          <div className="space-y-3">
            <div className="flex justify-between items-center pb-2 border-b">
              <span className="text-sm font-medium">Group By</span>
              {groupBy.length > 0 && (
                <button
                  onClick={onClear}
                  className="text-xs text-gray-600 hover:text-gray-800"
                >
                  Clear
                </button>
              )}
            </div>

            <div className="max-h-80 overflow-y-auto space-y-2">
              {columns.map((col) => (
                <label
                  key={col.id}
                  className="flex items-center space-x-2 cursor-pointer hover:bg-gray-50 p-2 rounded"
                >
                  <Checkbox.Root
                    checked={groupBy.includes(col.id)}
                    onCheckedChange={() => onToggle(col.id)}
                    className="w-4 h-4 bg-white border border-gray-300 rounded flex items-center justify-center data-[state=checked]:bg-blue-600 data-[state=checked]:border-blue-600"
                  >
                    <Checkbox.Indicator>
                      <CheckIcon />
                    </Checkbox.Indicator>
                  </Checkbox.Root>
                  <div className="flex-1">
                    <div className="text-sm font-medium">{col.header}</div>
                  </div>
                </label>
              ))}
            </div>

            {groupBy.length > 0 && (
              <div className="pt-2 border-t">
                <div className="text-xs font-medium text-gray-700 mb-2">Grouping Order:</div>
                <div className="space-y-1">
                  {groupBy.map((colId, idx) => {
                    const col = columns.find(c => c.id === colId);
                    return (
                      <div key={colId} className="flex items-center gap-2 text-sm bg-blue-50 px-2 py-1 rounded">
                        <span className="text-xs text-gray-500">#{idx + 1}</span>
                        <span className="flex-1">{col?.header}</span>
                      </div>
                    );
                  })}
                </div>
              </div>
            )}
          </div>

          <Popover.Close className="absolute top-2 right-2 inline-flex items-center justify-center w-6 h-6 rounded hover:bg-gray-100">
            <XIcon />
          </Popover.Close>
        </Popover.Content>
      </Popover.Portal>
    </Popover.Root>
  );
}

export function DataTable({ data, entityType, schema }) {
  const [visibleColumns, setVisibleColumns] = useState([]);
  const [groupBy, setGroupBy] = useState([]);

  // Generate all available columns from schema
  const allColumns = useMemo(() => {
    if (!entityType || !schema?.[entityType]) return [];
    
    const fields = schema[entityType].fields;
    const cols = Object.entries(fields).map(([fieldName, fieldInfo]) => ({
      id: fieldName,
      header: fieldInfo.name,
      accessorKey: fieldName,
      cell: ({ getValue }) => {
        const value = getValue();
        if (value === null || value === undefined) return '-';
        if (typeof value === 'object' && value !== null) {
          return value.name || value.id || JSON.stringify(value);
        }
        if (typeof value === 'number') {
          return value.toLocaleString();
        }
        if (typeof value === 'boolean') {
          return value ? 'Yes' : 'No';
        }
        return String(value);
      },
    }));

    return cols;
  }, [entityType, schema]);

  // Initialize visible columns when data loads
  useMemo(() => {
    if (allColumns.length > 0 && visibleColumns.length === 0) {
      // Show first 5 columns by default
      setVisibleColumns(allColumns.slice(0, Math.min(5, allColumns.length)).map(c => c.id));
    }
  }, [allColumns, visibleColumns.length]);

  // Filter columns based on visibility
  const columns = useMemo(() => {
    return allColumns.filter(col => visibleColumns.includes(col.id));
  }, [allColumns, visibleColumns]);

  const table = useReactTable({
    data: data || [],
    columns,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getGroupedRowModel: getGroupedRowModel(),
    getExpandedRowModel: getExpandedRowModel(),
    state: {
      grouping: groupBy,
    },
  });

  const toggleColumn = (columnId) => {
    setVisibleColumns(prev => 
      prev.includes(columnId) 
        ? prev.filter(id => id !== columnId)
        : [...prev, columnId]
    );
  };

  const selectAllColumns = () => {
    setVisibleColumns(allColumns.map(c => c.id));
  };

  const clearAllColumns = () => {
    setVisibleColumns([]);
  };

  const toggleGroupBy = (columnId) => {
    setGroupBy(prev => 
      prev.includes(columnId)
        ? prev.filter(id => id !== columnId)
        : [...prev, columnId]
    );
  };

  const clearGroupBy = () => {
    setGroupBy([]);
  };

  if (!data || data.length === 0) {
    return (
      <div className="text-center py-12 text-gray-500">
        No data to display. Select an entity type and load data.
      </div>
    );
  }

  if (allColumns.length === 0) {
    return (
      <div className="text-center py-12 text-gray-500">
        Loading schema...
      </div>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex gap-3">
        <ColumnSelector
          columns={allColumns}
          visibleColumns={visibleColumns}
          onToggle={toggleColumn}
          onSelectAll={selectAllColumns}
          onClearAll={clearAllColumns}
        />
        <GroupBySelector
          columns={allColumns}
          groupBy={groupBy}
          onToggle={toggleGroupBy}
          onClear={clearGroupBy}
        />
      </div>

      <div className="overflow-x-auto border border-gray-200 rounded-lg">
        <table className="min-w-full divide-y divide-gray-200">
          <thead className="bg-gray-50">
            {table.getHeaderGroups().map(headerGroup => (
              <tr key={headerGroup.id}>
                {headerGroup.headers.map(header => (
                  <th
                    key={header.id}
                    className="px-4 py-3 text-left text-xs font-medium text-gray-700 uppercase tracking-wider cursor-pointer hover:bg-gray-100"
                    onClick={header.column.getToggleSortingHandler()}
                  >
                    <div className="flex items-center gap-2">
                      {header.isPlaceholder ? null : (
                        <>
                          {flexRender(
                            header.column.columnDef.header,
                            header.getContext()
                          )}
                          {{
                            asc: ' ↑',
                            desc: ' ↓',
                          }[header.column.getIsSorted()] ?? null}
                        </>
                      )}
                    </div>
                  </th>
                ))}
              </tr>
            ))}
          </thead>
          <tbody className="bg-white divide-y divide-gray-200">
            {table.getRowModel().rows.map(row => (
              <tr 
                key={row.id} 
                className="hover:bg-gray-50"
                style={{ 
                  paddingLeft: row.depth > 0 ? `${row.depth * 2}rem` : undefined,
                  backgroundColor: row.getIsGrouped() ? '#f9fafb' : undefined,
                  fontWeight: row.getIsGrouped() ? 600 : undefined,
                }}
              >
                {row.getVisibleCells().map(cell => (
                  <td key={cell.id} className="px-4 py-3 text-sm text-gray-900">
                    {cell.getIsGrouped() ? (
                      <button
                        onClick={row.getToggleExpandedHandler()}
                        className="flex items-center gap-2"
                      >
                        <span>{row.getIsExpanded() ? '▼' : '▶'}</span>
                        {flexRender(cell.column.columnDef.cell, cell.getContext())}
                        <span className="text-gray-500">({row.subRows.length})</span>
                      </button>
                    ) : cell.getIsAggregated() ? (
                      flexRender(cell.column.columnDef.aggregatedCell ?? cell.column.columnDef.cell, cell.getContext())
                    ) : cell.getIsPlaceholder() ? null : (
                      flexRender(cell.column.columnDef.cell, cell.getContext())
                    )}
                  </td>
                ))}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className="text-sm text-gray-500">
        Showing {table.getRowModel().rows.length} rows
      </div>
    </div>
  );
}
