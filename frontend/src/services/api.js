
import axios from "axios";

const api = axios.create({
  baseURL: "/api/v1",
  timeout: 10000,
});

// ================================
// SOC Dashboard Analytics
// ================================

export async function getOverview() {
  const response = await api.get("/analytics/overview");
  return response.data;
}

export async function getTrends(days = 7) {
  const response = await api.get("/analytics/trends", {
    params: { days },
  });
  return response.data;
}

// ================================
// Security Events
// ================================

export async function getEvents(limit = 500) {
  const response = await api.get("/events/", {
    params: { limit },
  });
  return response.data;
}

export async function getEvent(eventId) {
  const response = await api.get(`/events/${eventId}`);
  return response.data;
}

// ================================
// Detection Engineering
// ================================

export async function getAlerts(limit = 500) {
  const response = await api.get("/alerts/", {
    params: { limit },
  });
  return response.data;
}

export async function getAlert(alertId) {
  const response = await api.get(`/alerts/${alertId}`);
  return response.data;
}

export async function runDetections() {
  const response = await api.post("/detections/run");
  return response.data;
}

// ================================
// Threat Hunting
// ================================

export async function getHunts() {
  const response = await api.get("/hunts/");
  return response.data;
}

export async function getHunt(huntId) {
  const response = await api.get(`/hunts/${huntId}`);
  return response.data;
}

export async function createHunt(payload) {
  const response = await api.post("/hunts/", payload);
  return response.data;
}

export async function executeHunt(huntId) {
  const response = await api.post(`/hunts/${huntId}/execute`);
  return response.data;
}

export async function getHuntEvidence(huntId) {
  const response = await api.get(`/hunts/${huntId}/evidence`);
  return response.data;
}

export async function addHuntEvidence(huntId, payload) {
  const response = await api.post(`/hunts/${huntId}/evidence`, payload);
  return response.data;
}

export async function completeHunt(huntId, conclusion) {
  const response = await api.post(`/hunts/${huntId}/complete`, {
    conclusion,
  });
  return response.data;
}

// ================================
// Incident Management
// ================================

export async function getIncidents(filters = {}) {
  const response = await api.get("/incidents/", {
    params: filters,
  });
  return response.data;
}

export async function getIncident(incidentId) {
  const response = await api.get(`/incidents/${incidentId}`);
  return response.data;
}

export async function createIncident(payload) {
  const response = await api.post("/incidents/", payload);
  return response.data;
}

export async function createIncidentFromAlert(alertId) {
  const response = await api.post(`/incidents/from-alert/${alertId}`);
  return response.data;
}

export async function assignIncident(incidentId, payload) {
  const response = await api.patch(
    `/incidents/${incidentId}/assign`,
    payload
  );
  return response.data;
}

export async function updateIncidentStatus(incidentId, payload) {
  const response = await api.patch(
    `/incidents/${incidentId}/status`,
    payload
  );
  return response.data;
}

export async function addIncidentNote(incidentId, payload) {
  const response = await api.post(
    `/incidents/${incidentId}/notes`,
    payload
  );
  return response.data;
}

export async function getIncidentActivities(incidentId) {
  const response = await api.get(
    `/incidents/${incidentId}/activities`
  );
  return response.data;
}

export async function linkAlertToIncident(incidentId, alertId) {
  const response = await api.post(
    `/incidents/${incidentId}/alerts/${alertId}`
  );
  return response.data;
}

export async function getIncidentAlerts(incidentId) {
  const response = await api.get(
    `/incidents/${incidentId}/alerts`
  );
  return response.data;
}

// ================================
// Axios Instance
// ================================

export default api;
