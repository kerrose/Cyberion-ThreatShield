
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
// Axios Instance
// ================================

export default api;
