import React from 'react';
import * as Dialog from '@radix-ui/react-dialog';
import { useState } from 'react';
import { TrashIcon, XIcon } from '../QueryBuilder/Icons.jsx';

export function TemplateManager({ templates, onLoadTemplate, onDeleteTemplate }) {
  if (!templates || templates.length === 0) {
    return (
      <div className="p-6 bg-white rounded-lg border border-gray-200">
        <h3 className="text-lg font-semibold text-gray-900 mb-2">Saved Templates</h3>
        <p className="text-sm text-gray-500">No templates saved yet. Create a report and save it as a template.</p>
      </div>
    );
  }

  return (
    <div className="p-6 bg-white rounded-lg border border-gray-200">
      <h3 className="text-lg font-semibold text-gray-900 mb-4">Saved Templates</h3>
      
      <div className="space-y-2">
        {templates.map(template => (
          <div
            key={template.id}
            className="flex items-center justify-between p-3 bg-gray-50 rounded border border-gray-200 hover:bg-gray-100"
          >
            <div className="flex-1">
              <div className="font-medium text-gray-900">{template.name}</div>
              <div className="text-sm text-gray-500">
                {template.entityType} • {template.config.fields?.length || 0} fields
                {template.config.groupBy?.length > 0 && ` • Grouped by ${template.config.groupBy.length}`}
              </div>
            </div>
            <div className="flex gap-2">
              <button
                onClick={() => onLoadTemplate(template)}
                className="px-3 py-1 text-sm bg-blue-600 text-white rounded hover:bg-blue-700"
              >
                Load
              </button>
              <button
                onClick={() => onDeleteTemplate(template.id)}
                className="p-1.5 hover:bg-red-100 rounded text-red-600"
                title="Delete template"
              >
                <TrashIcon />
              </button>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

export function SaveTemplateDialog({ open, onOpenChange, onSave }) {
  const [name, setName] = useState('');

  const handleSave = () => {
    if (name.trim()) {
      onSave(name.trim());
      setName('');
      onOpenChange(false);
    }
  };

  return (
    <Dialog.Root open={open} onOpenChange={onOpenChange}>
      <Dialog.Portal>
        <Dialog.Overlay className="fixed inset-0 bg-black/50" />
        <Dialog.Content className="fixed top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 w-full max-w-md p-6 bg-white rounded-lg shadow-xl">
          <Dialog.Title className="text-lg font-semibold text-gray-900 mb-4">
            Save Report Template
          </Dialog.Title>
          
          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-2">
                Template Name
              </label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="e.g., Shot Status by Sequence"
                className="w-full px-3 py-2 border border-gray-300 rounded-md focus:outline-none focus:ring-2 focus:ring-blue-500"
                autoFocus
                onKeyDown={(e) => {
                  if (e.key === 'Enter') handleSave();
                }}
              />
            </div>

            <div className="flex justify-end gap-3 pt-4">
              <Dialog.Close asChild>
                <button className="px-4 py-2 text-gray-700 hover:bg-gray-100 rounded-md">
                  Cancel
                </button>
              </Dialog.Close>
              <button
                onClick={handleSave}
                disabled={!name.trim()}
                className="px-4 py-2 bg-blue-600 text-white rounded-md hover:bg-blue-700 disabled:bg-gray-300 disabled:cursor-not-allowed"
              >
                Save
              </button>
            </div>
          </div>

          <Dialog.Close asChild>
            <button className="absolute top-4 right-4 p-1 hover:bg-gray-100 rounded">
              <XIcon />
            </button>
          </Dialog.Close>
        </Dialog.Content>
      </Dialog.Portal>
    </Dialog.Root>
  );
}
