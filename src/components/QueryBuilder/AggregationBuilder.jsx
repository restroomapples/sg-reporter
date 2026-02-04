import React from 'react';
import * as Select from '@radix-ui/react-select';
import * as Checkbox from '@radix-ui/react-checkbox';
import { ChevronDownIcon, CheckIcon, PlusIcon, TrashIcon } from './Icons.jsx';
import { getApplicableAggregations } from '../../lib/aggregations.js';

export function AggregationBuilder({ entityType, schema, aggregations, onChange }) {
  const fields = entityType && schema?.[entityType]?.fields 
    ? Object.entries(schema[entityType].fields)
    : [];

  const numericFields = fields.filter(([_, info]) => 
    info.data_type === 'number' || info.data_type === 'date' || info.data_type === 'date_time'
  );

  const addAggregation = () => {
    onChange([...aggregations, { field: '', functions: [] }]);
  };

  const removeAggregation = (index) => {
    onChange(aggregations.filter((_, i) => i !== index));
  };

  const updateAggregationField = (index, field) => {
    const updated = [...aggregations];
    updated[index] = { ...updated[index], field, functions: [] };
    onChange(updated);
  };

  const toggleFunction = (index, func) => {
    const updated = [...aggregations];
    const functions = updated[index].functions;
    
    if (functions.includes(func)) {
      updated[index].functions = functions.filter(f => f !== func);
    } else {
      updated[index].functions = [...functions, func];
    }
    
    onChange(updated);
  };

  if (!entityType) {
    return (
      <div className="space-y-2">
        <label className="text-sm font-medium text-gray-700">Aggregations</label>
        <div className="text-sm text-gray-500 italic">Select an entity type first</div>
      </div>
    );
  }

  return (
    <div className="space-y-2">
      <div className="flex items-center justify-between">
        <label className="text-sm font-medium text-gray-700">Aggregations</label>
        <button
          onClick={addAggregation}
          className="inline-flex items-center gap-1 px-2 py-1 text-xs bg-blue-600 text-white rounded hover:bg-blue-700"
        >
          <PlusIcon />
          Add
        </button>
      </div>

      {aggregations.length === 0 && (
        <div className="text-sm text-gray-500 italic">No aggregations defined</div>
      )}

      <div className="space-y-3">
        {aggregations.map((agg, index) => {
          const fieldInfo = agg.field ? schema[entityType].fields[agg.field] : null;
          const availableFunctions = fieldInfo 
            ? getApplicableAggregations(fieldInfo.data_type)
            : [];

          return (
            <div key={index} className="p-3 bg-gray-50 rounded border border-gray-200 space-y-3">
              <div className="flex items-start gap-2">
                <div className="flex-1">
                  <label className="block text-xs font-medium text-gray-700 mb-1">Field</label>
                  <Select.Root 
                    value={agg.field} 
                    onValueChange={(value) => updateAggregationField(index, value)}
                  >
                    <Select.Trigger className="inline-flex items-center justify-between w-full px-3 py-1.5 text-sm bg-white border border-gray-300 rounded hover:bg-gray-50">
                      <Select.Value placeholder="Select field..." />
                      <Select.Icon>
                        <ChevronDownIcon />
                      </Select.Icon>
                    </Select.Trigger>

                    <Select.Portal>
                      <Select.Content className="overflow-hidden bg-white rounded-md shadow-lg border border-gray-200">
                        <Select.Viewport className="p-1">
                          {numericFields.map(([fieldName, fieldInfo]) => (
                            <Select.Item
                              key={fieldName}
                              value={fieldName}
                              className="relative flex items-center px-8 py-2 text-sm rounded cursor-pointer select-none hover:bg-blue-50 focus:bg-blue-50 focus:outline-none data-[state=checked]:bg-blue-100"
                            >
                              <Select.ItemText>
                                {fieldInfo.name}
                                <span className="text-xs text-gray-500 ml-2">({fieldInfo.data_type})</span>
                              </Select.ItemText>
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

                <button
                  onClick={() => removeAggregation(index)}
                  className="mt-5 p-1.5 hover:bg-red-100 rounded text-red-600"
                  title="Remove aggregation"
                >
                  <TrashIcon />
                </button>
              </div>

              {agg.field && (
                <div>
                  <label className="block text-xs font-medium text-gray-700 mb-2">Functions</label>
                  <div className="grid grid-cols-2 gap-2">
                    {availableFunctions.map(({ value, label }) => (
                      <label
                        key={value}
                        className="flex items-center space-x-2 cursor-pointer hover:bg-gray-100 p-2 rounded"
                      >
                        <Checkbox.Root
                          checked={agg.functions.includes(value)}
                          onCheckedChange={() => toggleFunction(index, value)}
                          className="w-4 h-4 bg-white border border-gray-300 rounded flex items-center justify-center data-[state=checked]:bg-blue-600 data-[state=checked]:border-blue-600"
                        >
                          <Checkbox.Indicator>
                            <CheckIcon />
                          </Checkbox.Indicator>
                        </Checkbox.Root>
                        <span className="text-sm">{label}</span>
                      </label>
                    ))}
                  </div>
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
