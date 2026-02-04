import React from 'react';
import { useState } from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import * as Tabs from '@radix-ui/react-tabs';
import { QueryBuilder } from './components/QueryBuilder/QueryBuilder.jsx';
import { DataTable } from './components/ReportTable/DataTable.jsx';
import { ExportMenu } from './components/ExportMenu.jsx';
import { useShotGridSchema, useReportQuery } from './hooks/useReportData.js';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      refetchOnWindowFocus: false,
      retry: 1,
    },
  },
});

function AppContent() {
  const [currentConfig, setCurrentConfig] = useState(null);
  const [activeTab, setActiveTab] = useState('builder');

  const { data: schema, isLoading: schemaLoading } = useShotGridSchema();
  const { data: reportData, isLoading: reportLoading } = useReportQuery(currentConfig, !!currentConfig);

  const handleRunReport = (config) => {
    setCurrentConfig(config);
    setActiveTab('results');
  };

  if (schemaLoading) {
    return (
      <div className="min-h-screen bg-gray-100 flex items-center justify-center">
        <div className="text-center">
          <div className="text-lg font-medium text-gray-900 mb-2">Loading ShotGrid Schema...</div>
          <div className="text-sm text-gray-500">Please wait</div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gray-100">
      <div className="max-w-7xl mx-auto py-8 px-4">
        <header className="mb-8">
          <h1 className="text-3xl font-bold text-gray-900">ShotGrid Reporter</h1>
          <p className="text-gray-600 mt-2">Interactive data exploration with dynamic grouping</p>
        </header>

        <Tabs.Root value={activeTab} onValueChange={setActiveTab}>
          <Tabs.List className="flex gap-1 bg-white rounded-lg p-1 border border-gray-200 mb-6">
            <Tabs.Trigger
              value="builder"
              className="flex-1 px-4 py-2 text-sm font-medium rounded-md data-[state=active]:bg-blue-600 data-[state=active]:text-white data-[state=inactive]:text-gray-700 data-[state=inactive]:hover:bg-gray-100"
            >
              Select Data
            </Tabs.Trigger>
            <Tabs.Trigger
              value="results"
              className="flex-1 px-4 py-2 text-sm font-medium rounded-md data-[state=active]:bg-blue-600 data-[state=active]:text-white data-[state=inactive]:text-gray-700 data-[state=inactive]:hover:bg-gray-100"
            >
              Explore Data
            </Tabs.Trigger>
          </Tabs.List>

          <Tabs.Content value="builder">
            <QueryBuilder
              schema={schema}
              onRunReport={handleRunReport}
            />
          </Tabs.Content>

          <Tabs.Content value="results">
            <div className="space-y-4">
              <div className="flex justify-between items-center">
                <div>
                  {reportLoading && (
                    <div className="text-sm text-gray-600">Loading data...</div>
                  )}
                  {reportData && (
                    <div className="text-sm text-gray-600">
                      {currentConfig?.entityType} • {reportData.length} record{reportData.length === 1 ? '' : 's'}
                    </div>
                  )}
                </div>
                <ExportMenu data={reportData} disabled={!reportData || reportData.length === 0} />
              </div>

              <div className="bg-white rounded-lg p-6">
                {reportLoading ? (
                  <div className="text-center py-12 text-gray-500">
                    Loading data...
                  </div>
                ) : (
                  <DataTable 
                    data={reportData} 
                    entityType={currentConfig?.entityType}
                    schema={schema}
                  />
                )}
              </div>
            </div>
          </Tabs.Content>
        </Tabs.Root>
      </div>
    </div>
  );
}

export default function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <AppContent />
    </QueryClientProvider>
  );
}
