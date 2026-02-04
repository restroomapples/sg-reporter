import React from 'react';
import * as Select from '@radix-ui/react-select';
import { ChevronDownIcon, CheckIcon } from './Icons.jsx';

export function EntityTypeSelect({ value, onChange, schema }) {
  const entityTypes = schema ? Object.keys(schema) : [];
  
  return (
    <div className="space-y-2">
      <label className="text-sm font-medium text-gray-700">Entity Type</label>
      <Select.Root value={value} onValueChange={onChange}>
        <Select.Trigger className="inline-flex items-center justify-between w-full px-4 py-2 text-sm bg-white border border-gray-300 rounded-md hover:bg-gray-50 focus:outline-none focus:ring-2 focus:ring-blue-500">
          <Select.Value placeholder="Select entity type..." />
          <Select.Icon>
            <ChevronDownIcon />
          </Select.Icon>
        </Select.Trigger>

        <Select.Portal>
          <Select.Content className="overflow-hidden bg-white rounded-md shadow-lg border border-gray-200">
            <Select.Viewport className="p-1">
              {entityTypes.map((type) => (
                <Select.Item
                  key={type}
                  value={type}
                  className="relative flex items-center px-8 py-2 text-sm rounded cursor-pointer select-none hover:bg-blue-50 focus:bg-blue-50 focus:outline-none data-[state=checked]:bg-blue-100"
                >
                  <Select.ItemText>{type}</Select.ItemText>
                  <Select.ItemIndicator className="absolute left-2">
                    <CheckIcon />
                  </Select.ItemIndicator>
                </Select.Item>
              ))}
            </Select.Viewport>
          </Select.Content>
        </Select.Portal>
      </Select.Root>
    </div>
  );
}
