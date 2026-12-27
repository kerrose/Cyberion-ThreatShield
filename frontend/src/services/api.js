
import axios from "axios";

const api = axios.create({
  baseURL: "/api/v1",
  timeout: 10000,
});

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

export default api;
