const BACKEND = "http://localhost:8000";

// GET /api/schema/{entity_type}
export const sgFetchSchema = async (entityType) => {
  try {
    const res = await fetch(`${BACKEND}/api/schema/${entityType}`);
    if (!res.ok) throw new Error(`Schema error: ${res.status}`);
    return await res.json();
  } catch (error) {
    console.error("sgFetchSchema error:", error);
    return [];
  }
};

// GET /api/projects
export const sgFetchProjects = async () => {
  try {
    const res = await fetch(`${BACKEND}/api/projects`);
    if (!res.ok) throw new Error(`Projects error: ${res.status}`);
    return await res.json();
  } catch (error) {
    console.error("sgFetchProjects error:", error);
    return [{ id: 1, name: "Project 1 (failed to load from SG)" }];
  }
};

// POST /api/entity/search
export const sgFetchData = async ({ entityType, projectId, fields, filters, limit }) => {
  try {
    const res = await fetch(`${BACKEND}/api/entity/search`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ entity_type: entityType, project_id: projectId, fields, filters: filters || [], limit: limit || 0 }),
    });
    if (!res.ok) throw new Error(`Data error: ${res.status}`);
    return await res.json();
  } catch (error) {
    console.error("sgFetchData error:", error);
    return [];
  }
};

// GET /api/statuses
export const sgFetchStatuses = async () => {
  try {
    const res = await fetch(`${BACKEND}/api/statuses`);
    if (!res.ok) throw new Error(`Statuses error: ${res.status}`);
    return await res.json();
  } catch (error) {
    console.error("sgFetchStatuses error:", error);
    return {};
  }
};
