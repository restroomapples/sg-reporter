// Aggregation functions for TanStack Table

export const aggregationFunctions = {
  count: (columnId, leafRows) => leafRows.length,
  
  sum: (columnId, leafRows) => {
    return leafRows.reduce((sum, row) => {
      const value = row.getValue(columnId);
      return sum + (typeof value === 'number' ? value : 0);
    }, 0);
  },
  
  avg: (columnId, leafRows) => {
    const values = leafRows
      .map(row => row.getValue(columnId))
      .filter(v => typeof v === 'number');
    
    if (values.length === 0) return 0;
    return values.reduce((a, b) => a + b, 0) / values.length;
  },
  
  min: (columnId, leafRows) => {
    const values = leafRows
      .map(row => row.getValue(columnId))
      .filter(v => typeof v === 'number');
    
    if (values.length === 0) return 0;
    return Math.min(...values);
  },
  
  max: (columnId, leafRows) => {
    const values = leafRows
      .map(row => row.getValue(columnId))
      .filter(v => typeof v === 'number');
    
    if (values.length === 0) return 0;
    return Math.max(...values);
  },
  
  percentile: (percentile) => (columnId, leafRows) => {
    const values = leafRows
      .map(row => row.getValue(columnId))
      .filter(v => typeof v === 'number')
      .sort((a, b) => a - b);
    
    if (values.length === 0) return 0;
    
    const index = Math.ceil((percentile / 100) * values.length) - 1;
    return values[Math.max(0, index)];
  }
};

export const AVAILABLE_AGGREGATIONS = [
  { value: 'count', label: 'Count' },
  { value: 'sum', label: 'Sum' },
  { value: 'avg', label: 'Average' },
  { value: 'min', label: 'Min' },
  { value: 'max', label: 'Max' },
  { value: 'p25', label: '25th Percentile' },
  { value: 'p50', label: 'Median' },
  { value: 'p75', label: '75th Percentile' },
  { value: 'p90', label: '90th Percentile' },
  { value: 'p95', label: '95th Percentile' },
];

export function getApplicableAggregations(dataType) {
  switch (dataType) {
    case 'number':
      return AVAILABLE_AGGREGATIONS;
    case 'date':
    case 'date_time':
      return [
        { value: 'count', label: 'Count' },
        { value: 'min', label: 'Earliest' },
        { value: 'max', label: 'Latest' },
      ];
    default:
      return [{ value: 'count', label: 'Count' }];
  }
}

export function formatAggregatedValue(value, aggregationType, dataType) {
  if (value === null || value === undefined) return '-';
  
  if (dataType === 'number') {
    if (aggregationType === 'avg') {
      return value.toFixed(2);
    }
    return Math.round(value);
  }
  
  if (dataType === 'date' || dataType === 'date_time') {
    return new Date(value).toLocaleDateString();
  }
  
  return value;
}
