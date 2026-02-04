import React from 'react';
import * as DropdownMenu from '@radix-ui/react-dropdown-menu';
import { DownloadIcon } from './QueryBuilder/Icons.jsx';
import { useExportCSV, useExportExcel } from '../hooks/useReportData.js';

export function ExportMenu({ data, disabled }) {
  const exportCSV = useExportCSV();
  const exportExcel = useExportExcel();

  const handleExportCSV = async () => {
    try {
      const result = await exportCSV.mutateAsync(data);
      // In a real app, trigger download here
      console.log('CSV export:', result);
      alert('CSV export ready (check console for mock result)');
    } catch (error) {
      console.error('Export failed:', error);
      alert('Export failed');
    }
  };

  const handleExportExcel = async () => {
    try {
      const result = await exportExcel.mutateAsync(data);
      // In a real app, trigger download here
      console.log('Excel export:', result);
      alert('Excel export ready (check console for mock result)');
    } catch (error) {
      console.error('Export failed:', error);
      alert('Export failed');
    }
  };

  return (
    <DropdownMenu.Root>
      <DropdownMenu.Trigger asChild>
        <button
          disabled={disabled}
          className="inline-flex items-center gap-2 px-4 py-2 bg-gray-100 text-gray-700 rounded-md hover:bg-gray-200 disabled:bg-gray-50 disabled:text-gray-400 disabled:cursor-not-allowed"
        >
          <DownloadIcon />
          Export
        </button>
      </DropdownMenu.Trigger>

      <DropdownMenu.Portal>
        <DropdownMenu.Content
          className="min-w-[160px] bg-white rounded-md shadow-lg border border-gray-200 p-1"
          sideOffset={5}
        >
          <DropdownMenu.Item
            onClick={handleExportCSV}
            className="flex items-center px-3 py-2 text-sm rounded cursor-pointer hover:bg-blue-50 focus:bg-blue-50 focus:outline-none"
          >
            Export as CSV
          </DropdownMenu.Item>
          
          <DropdownMenu.Item
            onClick={handleExportExcel}
            className="flex items-center px-3 py-2 text-sm rounded cursor-pointer hover:bg-blue-50 focus:bg-blue-50 focus:outline-none"
          >
            Export as Excel
          </DropdownMenu.Item>
        </DropdownMenu.Content>
      </DropdownMenu.Portal>
    </DropdownMenu.Root>
  );
}
