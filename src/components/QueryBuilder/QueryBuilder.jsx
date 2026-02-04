import React from 'react';
import { useState } from 'react';
import { EntityTypeSelect } from './EntityTypeSelect.jsx';

export function QueryBuilder({ schema, onRunReport }) {
  const [entityType, setEntityType] = useState('');

  const handleRunReport = () => {
    if (entityType) {
      onRunReport({ entityType });
    }
  };

  const isValid = entityType;

  return (
    <div className="space-y-6 p-6 bg-white rounded-lg border border-gray-200">
      <div>
        <h2 className="text-lg font-semibold text-gray-900 mb-4">Select Data Source</h2>
        
        <div className="space-y-4">
          <EntityTypeSelect 
            value={entityType}
            onChange={setEntityType}
            schema={schema}
          />
        </div>
      </div>

      <div className="flex gap-3 pt-4 border-t">
        <button
          onClick={handleRunReport}
          disabled={!isValid}
          className="flex-1 px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 disabled:bg-gray-300 disabled:cursor-not-allowed font-medium"
        >
          Load Data
        </button>
      </div>
    </div>
  );
}
