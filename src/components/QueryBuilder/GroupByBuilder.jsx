import React from 'react';
import * as Popover from '@radix-ui/react-popover';
import * as Checkbox from '@radix-ui/react-checkbox';
import { CheckIcon, XIcon } from './Icons.jsx';

export function GroupByBuilder({ entityType, schema, groupBy, onChange }) {
  const fields = entityType && schema?.[entityType]?.fields 
    ? Object.entries(schema[entityType].fields)
    : [];

  const toggleField = (fieldName) => {
    if (groupBy.includes(fieldName)) {
      onChange(groupBy.filter(f => f !== fieldName));
    } else {
      onChange([...groupBy, fieldName]);
    }
  };

  const moveUp = (index) => {
    if (index === 0) return;
    const newGroupBy = [...groupBy];
    [newGroupBy[index - 1], newGroupBy[index]] = [newGroupBy[index], newGroupBy[index - 1]];
    onChange(newGroupBy);
  };

  const moveDown = (index) => {
    if (index === groupBy.length - 1) return;
    const newGroupBy = [...groupBy];
    [newGroupBy[index], newGroupBy[index + 1]] = [newGroupBy[index + 1], newGroupBy[index]];
    onChange(newGroupBy);
  };

  if (!entityType) {
    return (
      <div className="space-y-2">
        <label className="text-sm font-medium text-gray-700">Group By</label>
        <div className="text-sm text-gray-500 italic">Select an entity type first</div>
      </div>
    );
  }

  return (
    <div className="space-y-2">
      <label className="text-sm font-medium text-gray-700">Group By</label>
      
      <Popover.Root>
        <Popover.Trigger className="inline-flex items-center justify-between w-full px-4 py-2 text-sm bg-white border border-gray-300 rounded-md hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-blue-500">
          <span>
            {groupBy.length === 0 
              ? 'No grouping' 
              : `Grouped by ${groupBy.length} field${groupBy.length === 1 ? '' : 's'}`}
          </span>
          <svg width="15" height="15" viewBox="0 0 15 15" fill="none">
            <path d="M3.13523 6.15803C3.3241 5.95657 3.64052 5.94637 3.84197 6.13523L7.5 9.56464L11.158 6.13523C11.3595 5.94637 11.6759 5.95657 11.8648 6.15803C12.0536 6.35949 12.0434 6.67591 11.842 6.86477L7.84197 10.6148C7.64964 10.7951 7.35036 10.7951 7.15803 10.6148L3.15803 6.86477C2.95657 6.67591 2.94637 6.35949 3.13523 6.15803Z" fill="currentColor" fillRule="evenodd" clipRule="evenodd"></path>
          </svg>
        </Popover.Trigger>

        <Popover.Portal>
          <Popover.Content 
            className="w-80 bg-white rounded-md shadow-lg border border-gray-200 p-4"
            sideOffset={5}
          >
            <div className="space-y-3">
              <div className="flex justify-between items-center pb-2 border-b">
                <span className="text-sm font-medium">Group By Fields</span>
                {groupBy.length > 0 && (
                  <button
                    onClick={() => onChange([])}
                    className="text-xs text-gray-600 hover:text-gray-800"
                  >
                    Clear
                  </button>
                )}
              </div>

              <div className="max-h-80 overflow-y-auto space-y-2">
                {fields.map(([fieldName, fieldInfo]) => (
                  <label
                    key={fieldName}
                    className="flex items-center space-x-2 cursor-pointer hover:bg-gray-50 p-2 rounded"
                  >
                    <Checkbox.Root
                      checked={groupBy.includes(fieldName)}
                      onCheckedChange={() => toggleField(fieldName)}
                      className="w-4 h-4 bg-white border border-gray-300 rounded flex items-center justify-center data-[state=checked]:bg-blue-600 data-[state=checked]:border-blue-600"
                    >
                      <Checkbox.Indicator>
                        <CheckIcon />
                      </Checkbox.Indicator>
                    </Checkbox.Root>
                    <div className="flex-1">
                      <div className="text-sm font-medium">{fieldInfo.name}</div>
                      <div className="text-xs text-gray-500">{fieldName}</div>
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

      {groupBy.length > 0 && (
        <div className="space-y-2 mt-2 p-3 bg-gray-50 rounded border border-gray-200">
          <div className="text-xs font-medium text-gray-700">Grouping Order:</div>
          {groupBy.map((fieldName, index) => {
            const fieldInfo = schema[entityType].fields[fieldName];
            return (
              <div
                key={fieldName}
                className="flex items-center justify-between gap-2 px-2 py-1.5 bg-white rounded border border-gray-200"
              >
                <div className="flex items-center gap-2">
                  <span className="text-xs font-medium text-gray-500">#{index + 1}</span>
                  <span className="text-sm">{fieldInfo.name}</span>
                </div>
                <div className="flex gap-1">
                  <button
                    onClick={() => moveUp(index)}
                    disabled={index === 0}
                    className="p-1 hover:bg-gray-100 rounded disabled:opacity-30 disabled:cursor-not-allowed"
                    title="Move up"
                  >
                    ↑
                  </button>
                  <button
                    onClick={() => moveDown(index)}
                    disabled={index === groupBy.length - 1}
                    className="p-1 hover:bg-gray-100 rounded disabled:opacity-30 disabled:cursor-not-allowed"
                    title="Move down"
                  >
                    ↓
                  </button>
                  <button
                    onClick={() => toggleField(fieldName)}
                    className="p-1 hover:bg-red-100 rounded"
                    title="Remove"
                  >
                    <XIcon />
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}
