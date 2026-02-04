// Mock ShotGrid API - Replace these with real ShotGrid API calls later

// Simulated delay for realistic API behavior
const delay = (ms) => new Promise(resolve => setTimeout(resolve, ms));

// Mock schema data - mimics ShotGrid schema structure
export const mockSchema = {
  Shot: {
    fields: {
      code: { data_type: 'text', name: 'Shot Code' },
      sg_status_list: { 
        data_type: 'status_list', 
        name: 'Status',
        properties: {
          valid_values: ['wtg', 'ip', 'rev', 'fin', 'omt']
        }
      },
      sg_sequence: { data_type: 'entity', name: 'Sequence' },
      sg_cut_in: { data_type: 'number', name: 'Cut In' },
      sg_cut_out: { data_type: 'number', name: 'Cut Out' },
      sg_cut_duration: { data_type: 'number', name: 'Cut Duration' },
      description: { data_type: 'text', name: 'Description' },
      created_at: { data_type: 'date_time', name: 'Date Created' },
      updated_at: { data_type: 'date_time', name: 'Date Updated' },
      project: { data_type: 'entity', name: 'Project' },
      sg_priority: { data_type: 'number', name: 'Priority' }
    }
  },
  Asset: {
    fields: {
      code: { data_type: 'text', name: 'Asset Name' },
      sg_status_list: { 
        data_type: 'status_list', 
        name: 'Status',
        properties: {
          valid_values: ['wtg', 'ip', 'rev', 'fin', 'omt']
        }
      },
      sg_asset_type: { 
        data_type: 'list', 
        name: 'Asset Type',
        properties: {
          valid_values: ['Character', 'Prop', 'Environment', 'Vehicle']
        }
      },
      description: { data_type: 'text', name: 'Description' },
      created_at: { data_type: 'date_time', name: 'Date Created' },
      updated_at: { data_type: 'date_time', name: 'Date Updated' },
      project: { data_type: 'entity', name: 'Project' },
      sg_priority: { data_type: 'number', name: 'Priority' }
    }
  },
  Task: {
    fields: {
      content: { data_type: 'text', name: 'Task Name' },
      sg_status_list: { 
        data_type: 'status_list', 
        name: 'Status',
        properties: {
          valid_values: ['wtg', 'rdy', 'ip', 'rev', 'fin', 'omt']
        }
      },
      entity: { data_type: 'entity', name: 'Link' },
      task_assignees: { data_type: 'multi_entity', name: 'Assigned To' },
      est_in_mins: { data_type: 'number', name: 'Estimate (mins)' },
      time_logs_sum: { data_type: 'number', name: 'Time Logged (mins)' },
      start_date: { data_type: 'date', name: 'Start Date' },
      due_date: { data_type: 'date', name: 'Due Date' },
      created_at: { data_type: 'date_time', name: 'Date Created' },
      project: { data_type: 'entity', name: 'Project' }
    }
  },
  Version: {
    fields: {
      code: { data_type: 'text', name: 'Version Name' },
      sg_status_list: { 
        data_type: 'status_list', 
        name: 'Status',
        properties: {
          valid_values: ['rev', 'appr', 'omt']
        }
      },
      entity: { data_type: 'entity', name: 'Link' },
      user: { data_type: 'entity', name: 'Artist' },
      frame_count: { data_type: 'number', name: 'Frame Count' },
      frame_range: { data_type: 'text', name: 'Frame Range' },
      created_at: { data_type: 'date_time', name: 'Date Created' },
      description: { data_type: 'text', name: 'Description' },
      project: { data_type: 'entity', name: 'Project' }
    }
  }
};

// Mock data generators
const statuses = ['wtg', 'ip', 'rev', 'fin', 'omt'];
const sequences = ['SEQ_010', 'SEQ_020', 'SEQ_030', 'SEQ_040'];
const assetTypes = ['Character', 'Prop', 'Environment', 'Vehicle'];
const projects = ['Project Alpha', 'Project Beta'];

const generateShots = (count = 100) => {
  const shots = [];
  for (let i = 1; i <= count; i++) {
    const seqIndex = Math.floor((i - 1) / 25);
    const shotNum = ((i - 1) % 25) + 1;
    const cutDuration = Math.floor(Math.random() * 200) + 24;
    
    shots.push({
      id: i,
      type: 'Shot',
      code: `${sequences[seqIndex]}_SH${String(shotNum).padStart(3, '0')}`,
      sg_status_list: statuses[Math.floor(Math.random() * statuses.length)],
      sg_sequence: { type: 'Sequence', id: seqIndex + 1, name: sequences[seqIndex] },
      sg_cut_in: 1001,
      sg_cut_out: 1001 + cutDuration,
      sg_cut_duration: cutDuration,
      description: `Shot ${i} description`,
      created_at: new Date(2024, Math.floor(Math.random() * 12), Math.floor(Math.random() * 28)).toISOString(),
      updated_at: new Date(2024, Math.floor(Math.random() * 12), Math.floor(Math.random() * 28)).toISOString(),
      project: { type: 'Project', id: 1, name: projects[0] },
      sg_priority: Math.floor(Math.random() * 5) + 1
    });
  }
  return shots;
};

const generateAssets = (count = 50) => {
  const assets = [];
  for (let i = 1; i <= count; i++) {
    assets.push({
      id: i,
      type: 'Asset',
      code: `ASSET_${String(i).padStart(3, '0')}`,
      sg_status_list: statuses[Math.floor(Math.random() * statuses.length)],
      sg_asset_type: assetTypes[Math.floor(Math.random() * assetTypes.length)],
      description: `Asset ${i} description`,
      created_at: new Date(2024, Math.floor(Math.random() * 12), Math.floor(Math.random() * 28)).toISOString(),
      updated_at: new Date(2024, Math.floor(Math.random() * 12), Math.floor(Math.random() * 28)).toISOString(),
      project: { type: 'Project', id: Math.random() > 0.5 ? 1 : 2, name: projects[Math.random() > 0.5 ? 0 : 1] },
      sg_priority: Math.floor(Math.random() * 5) + 1
    });
  }
  return assets;
};

const generateTasks = (count = 200) => {
  const tasks = [];
  const taskTypes = ['Animation', 'Lighting', 'FX', 'Comp', 'Modeling', 'Rigging'];
  const taskStatuses = ['wtg', 'rdy', 'ip', 'rev', 'fin', 'omt'];
  
  for (let i = 1; i <= count; i++) {
    const estimate = Math.floor(Math.random() * 480) + 60;
    const logged = Math.floor(Math.random() * estimate * 1.2);
    
    tasks.push({
      id: i,
      type: 'Task',
      content: `${taskTypes[Math.floor(Math.random() * taskTypes.length)]}`,
      sg_status_list: taskStatuses[Math.floor(Math.random() * taskStatuses.length)],
      entity: Math.random() > 0.5 
        ? { type: 'Shot', id: Math.floor(Math.random() * 100) + 1 }
        : { type: 'Asset', id: Math.floor(Math.random() * 50) + 1 },
      task_assignees: [
        { type: 'HumanUser', id: Math.floor(Math.random() * 10) + 1, name: `Artist ${Math.floor(Math.random() * 10) + 1}` }
      ],
      est_in_mins: estimate,
      time_logs_sum: logged,
      start_date: new Date(2024, Math.floor(Math.random() * 12), Math.floor(Math.random() * 28)).toISOString().split('T')[0],
      due_date: new Date(2024, Math.floor(Math.random() * 12), Math.floor(Math.random() * 28)).toISOString().split('T')[0],
      created_at: new Date(2024, Math.floor(Math.random() * 12), Math.floor(Math.random() * 28)).toISOString(),
      project: { type: 'Project', id: 1, name: projects[0] }
    });
  }
  return tasks;
};

const generateVersions = (count = 150) => {
  const versions = [];
  const versionStatuses = ['rev', 'appr', 'omt'];
  
  for (let i = 1; i <= count; i++) {
    const frameCount = Math.floor(Math.random() * 200) + 24;
    
    versions.push({
      id: i,
      type: 'Version',
      code: `v${String(i).padStart(3, '0')}`,
      sg_status_list: versionStatuses[Math.floor(Math.random() * versionStatuses.length)],
      entity: Math.random() > 0.3 
        ? { type: 'Shot', id: Math.floor(Math.random() * 100) + 1 }
        : { type: 'Asset', id: Math.floor(Math.random() * 50) + 1 },
      user: { type: 'HumanUser', id: Math.floor(Math.random() * 10) + 1, name: `Artist ${Math.floor(Math.random() * 10) + 1}` },
      frame_count: frameCount,
      frame_range: `1001-${1001 + frameCount}`,
      created_at: new Date(2024, Math.floor(Math.random() * 12), Math.floor(Math.random() * 28)).toISOString(),
      description: `Version ${i} notes`,
      project: { type: 'Project', id: 1, name: projects[0] }
    });
  }
  return versions;
};

// Mock data storage
const mockData = {
  Shot: generateShots(),
  Asset: generateAssets(),
  Task: generateTasks(),
  Version: generateVersions()
};

// Mock API functions
export async function fetchSchema() {
  await delay(300);
  return mockSchema;
}

export async function fetchEntities(entityType, filters = {}) {
  await delay(500);
  
  let data = mockData[entityType] || [];
  
  // Simple filtering logic (you can enhance this)
  if (filters.project) {
    data = data.filter(item => item.project?.name === filters.project);
  }
  if (filters.status) {
    data = data.filter(item => item.sg_status_list === filters.status);
  }
  
  return data;
}

export async function executeReport(config) {
  await delay(500);
  
  const { entityType, filters } = config;
  
  // Fetch and return all data
  let data = await fetchEntities(entityType, filters);
  
  return data;
}

// Mock template storage (in real app, this would be backend/database)
let mockTemplates = [
  {
    id: '1',
    name: 'Shot Status by Sequence',
    entityType: 'Shot',
    config: {
      fields: ['code', 'sg_status_list', 'sg_cut_duration'],
      groupBy: ['sg_sequence', 'sg_status_list'],
      aggregations: [
        { field: 'sg_cut_duration', functions: ['sum', 'avg'] }
      ],
      filters: {}
    },
    createdAt: new Date().toISOString()
  },
  {
    id: '2',
    name: 'Asset by Type and Status',
    entityType: 'Asset',
    config: {
      fields: ['code', 'sg_asset_type', 'sg_status_list'],
      groupBy: ['sg_asset_type', 'sg_status_list'],
      aggregations: [],
      filters: {}
    },
    createdAt: new Date().toISOString()
  }
];

export async function fetchTemplates() {
  await delay(200);
  return [...mockTemplates];
}

export async function saveTemplate(template) {
  await delay(300);
  const newTemplate = {
    ...template,
    id: String(Date.now()),
    createdAt: new Date().toISOString()
  };
  mockTemplates.push(newTemplate);
  return newTemplate;
}

export async function deleteTemplate(id) {
  await delay(200);
  mockTemplates = mockTemplates.filter(t => t.id !== id);
  return { success: true };
}

export async function exportToCSV(data) {
  await delay(500);
  // In real implementation, generate CSV file
  return { url: '/downloads/report.csv', filename: 'report.csv' };
}

export async function exportToExcel(data) {
  await delay(800);
  // In real implementation, generate Excel file
  return { url: '/downloads/report.xlsx', filename: 'report.xlsx' };
}
