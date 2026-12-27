
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Activity,
  AlertCircle,
  ChevronLeft,
  ChevronRight,
  Clock,
  Filter,
  Globe,
  Monitor,
  RefreshCw,
  Search,
  ShieldAlert,
  User,
  X,
} from "lucide-react";
import { getEvent, getEvents } from "../services/api";
import "./EventsPage.css";

const PAGE_SIZE = 10;

const severityStyles = {
  low: "severity-low",
  medium: "severity-medium",
  high: "severity-high",
  critical: "severity-critical",
};

function formatDate(value) {
  if (!value) return "N/A";

  const date = new Date(value);

  if (Number.isNaN(date.getTime())) return "N/A";

  return date.toLocaleString();
}

function SeverityBadge({ severity }) {
  const value = (severity || "low").toLowerCase();

  return (
    <span className={`event-severity ${severityStyles[value] || "severity-low"}`}>
      {value}
    </span>
  );
}

function EventDetails({ event, onClose }) {
  if (!event) return null;

  return (
    <div className="event-modal-backdrop" onClick={onClose}>
      <section
        className="event-details-panel"
        onClick={(e) => e.stopPropagation()}
      >
        <div className="event-details-header">
          <div>
            <span className="event-eyebrow">EVENT INVESTIGATION</span>
            <h2>Event #{event.id}</h2>
          </div>

          <button
            className="event-icon-button"
            onClick={onClose}
            aria-label="Close event details"
          >
            <X size={19} />
          </button>
        </div>

        <div className="event-detail-type">
          <div>
            <span className="event-detail-label">Event type</span>
            <h3>{event.event_type}</h3>
          </div>
          <SeverityBadge severity={event.severity} />
        </div>

        <div className="event-detail-grid">
          <div className="event-detail-card">
            <Monitor size={17} />
            <span>Hostname</span>
            <strong>{event.hostname || "N/A"}</strong>
          </div>

          <div className="event-detail-card">
            <Activity size={17} />
            <span>Source</span>
            <strong>{event.source || "N/A"}</strong>
          </div>

          <div className="event-detail-card">
            <User size={17} />
            <span>Username</span>
            <strong>{event.username || "N/A"}</strong>
          </div>

          <div className="event-detail-card">
            <Globe size={17} />
            <span>Source IP</span>
            <strong>{event.source_ip || "N/A"}</strong>
          </div>

          <div className="event-detail-card">
            <Globe size={17} />
            <span>Destination IP</span>
            <strong>{event.destination_ip || "N/A"}</strong>
          </div>

          <div className="event-detail-card">
            <Clock size={17} />
            <span>Event time</span>
            <strong>{formatDate(event.event_time)}</strong>
          </div>
        </div>

        <div className="event-raw-log">
          <div className="event-section-heading">
            <h3>Raw event log</h3>
            <span>ORIGINAL DATA</span>
          </div>

          <pre>{event.raw_log || "No raw log data available."}</pre>
        </div>

        <div className="event-created-at">
          <span>Database record created</span>
          <strong>{formatDate(event.created_at)}</strong>
        </div>
      </section>
    </div>
  );
}

export default function EventsPage() {
  const [events, setEvents] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [search, setSearch] = useState("");
  const [severity, setSeverity] = useState("all");
  const [eventType, setEventType] = useState("all");
  const [page, setPage] = useState(1);
  const [selectedEvent, setSelectedEvent] = useState(null);
  const [detailsLoading, setDetailsLoading] = useState(false);

  const loadEvents = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const data = await getEvents(500);
      setEvents(Array.isArray(data) ? data : []);
      setPage(1);
    } catch (err) {
      setError(
        err.response?.data?.detail ||
          err.message ||
          "Unable to retrieve security events."
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadEvents();
  }, [loadEvents]);

  const eventTypes = useMemo(() => {
    return [...new Set(events.map((event) => event.event_type).filter(Boolean))]
      .sort((a, b) => a.localeCompare(b));
  }, [events]);

  const filteredEvents = useMemo(() => {
    const query = search.trim().toLowerCase();

    return events.filter((event) => {
      const matchesSearch =
        !query ||
        [
          event.event_type,
          event.source,
          event.hostname,
          event.username,
          event.source_ip,
          event.destination_ip,
          String(event.id),
        ].some((value) => String(value || "").toLowerCase().includes(query));

      const matchesSeverity =
        severity === "all" ||
        (event.severity || "low").toLowerCase() === severity;

      const matchesType =
        eventType === "all" || event.event_type === eventType;

      return matchesSearch && matchesSeverity && matchesType;
    });
  }, [events, search, severity, eventType]);

  const totalPages = Math.max(1, Math.ceil(filteredEvents.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);

  const paginatedEvents = filteredEvents.slice(
    (currentPage - 1) * PAGE_SIZE,
    currentPage * PAGE_SIZE
  );

  const severityCounts = useMemo(() => {
    return events.reduce(
      (counts, event) => {
        const level = (event.severity || "low").toLowerCase();
        counts[level] = (counts[level] || 0) + 1;
        return counts;
      },
      { low: 0, medium: 0, high: 0, critical: 0 }
    );
  }, [events]);

  async function openEvent(eventId) {
    setDetailsLoading(true);
    setSelectedEvent(null);

    try {
      const data = await getEvent(eventId);
      setSelectedEvent(data);
    } catch {
      const fallback = events.find((event) => event.id === eventId);
      setSelectedEvent(fallback || null);
    } finally {
      setDetailsLoading(false);
    }
  }

  function updateSearch(value) {
    setSearch(value);
    setPage(1);
  }

  function updateSeverity(value) {
    setSeverity(value);
    setPage(1);
  }

  function updateEventType(value) {
    setEventType(value);
    setPage(1);
  }

  return (
    <div className="events-page">
      <div className="events-page-header">
        <div>
          <span className="event-eyebrow">SECURITY OPERATIONS CENTER</span>
          <h1>Security Events</h1>
          <p>Monitor, filter and investigate collected security events.</p>
        </div>

        <button
          className="events-refresh-button"
          onClick={loadEvents}
          disabled={loading}
        >
          <RefreshCw size={16} className={loading ? "spin" : ""} />
          Refresh
        </button>
      </div>

      <div className="events-stat-grid">
        <div className="events-stat-card">
          <div className="events-stat-icon total-icon">
            <Activity size={19} />
          </div>
          <div>
            <span>Total events loaded</span>
            <strong>{events.length}</strong>
          </div>
        </div>

        <div className="events-stat-card">
          <div className="events-stat-icon critical-icon">
            <ShieldAlert size={19} />
          </div>
          <div>
            <span>Critical</span>
            <strong>{severityCounts.critical}</strong>
          </div>
        </div>

        <div className="events-stat-card">
          <div className="events-stat-icon high-icon">
            <AlertCircle size={19} />
          </div>
          <div>
            <span>High severity</span>
            <strong>{severityCounts.high}</strong>
          </div>
        </div>

        <div className="events-stat-card">
          <div className="events-stat-icon medium-icon">
            <Filter size={19} />
          </div>
          <div>
            <span>Matching results</span>
            <strong>{filteredEvents.length}</strong>
          </div>
        </div>
      </div>

      <div className="events-toolbar">
        <div className="events-search">
          <Search size={17} />
          <input
            type="text"
            placeholder="Search hostname, username, IP, event type..."
            value={search}
            onChange={(e) => updateSearch(e.target.value)}
          />
          {search && (
            <button onClick={() => updateSearch("")} aria-label="Clear search">
              <X size={15} />
            </button>
          )}
        </div>

        <select
          value={severity}
          onChange={(e) => updateSeverity(e.target.value)}
          aria-label="Filter by severity"
        >
          <option value="all">All severities</option>
          <option value="critical">Critical</option>
          <option value="high">High</option>
          <option value="medium">Medium</option>
          <option value="low">Low</option>
        </select>

        <select
          value={eventType}
          onChange={(e) => updateEventType(e.target.value)}
          aria-label="Filter by event type"
        >
          <option value="all">All event types</option>
          {eventTypes.map((type) => (
            <option key={type} value={type}>
              {type}
            </option>
          ))}
        </select>
      </div>

      {error && (
        <div className="events-error">
          <AlertCircle size={18} />
          <span>{error}</span>
          <button onClick={loadEvents}>Retry</button>
        </div>
      )}

      <div className="events-table-container">
        <div className="events-table-heading">
          <div>
            <h2>Event records</h2>
            <span>Latest records returned by the event API</span>
          </div>
          <span className="events-record-count">
            {filteredEvents.length} records
          </span>
        </div>

        {loading ? (
          <div className="events-empty-state">
            <RefreshCw size={24} className="spin" />
            <p>Loading security events...</p>
          </div>
        ) : !error && paginatedEvents.length === 0 ? (
          <div className="events-empty-state">
            <Search size={26} />
            <h3>No events found</h3>
            <p>Try changing your search terms or filters.</p>
          </div>
        ) : (
          <div className="events-table-scroll">
            <table className="events-table">
              <thead>
                <tr>
                  <th>EVENT ID</th>
                  <th>EVENT TYPE</th>
                  <th>SEVERITY</th>
                  <th>HOSTNAME</th>
                  <th>USERNAME</th>
                  <th>SOURCE IP</th>
                  <th>EVENT TIME</th>
                  <th></th>
                </tr>
              </thead>

              <tbody>
                {paginatedEvents.map((event) => (
                  <tr key={event.id} onClick={() => openEvent(event.id)}>
                    <td className="event-id">#{event.id}</td>
                    <td className="event-type-cell">{event.event_type}</td>
                    <td>
                      <SeverityBadge severity={event.severity} />
                    </td>
                    <td>{event.hostname || "N/A"}</td>
                    <td>{event.username || "N/A"}</td>
                    <td className="event-ip">{event.source_ip || "N/A"}</td>
                    <td className="event-time">
                      {formatDate(event.event_time)}
                    </td>
                    <td>
                      <button
                        className="event-view-button"
                        onClick={(e) => {
                          e.stopPropagation();
                          openEvent(event.id);
                        }}
                      >
                        View
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}

        {!loading && filteredEvents.length > 0 && (
          <div className="events-pagination">
            <span>
              Showing {(currentPage - 1) * PAGE_SIZE + 1}–
              {Math.min(currentPage * PAGE_SIZE, filteredEvents.length)} of{" "}
              {filteredEvents.length}
            </span>

            <div>
              <button
                disabled={currentPage === 1}
                onClick={() => setPage((value) => Math.max(1, value - 1))}
                aria-label="Previous page"
              >
                <ChevronLeft size={17} />
              </button>

              <span>
                Page {currentPage} of {totalPages}
              </span>

              <button
                disabled={currentPage >= totalPages}
                onClick={() =>
                  setPage((value) => Math.min(totalPages, value + 1))
                }
                aria-label="Next page"
              >
                <ChevronRight size={17} />
              </button>
            </div>
          </div>
        )}
      </div>

      {detailsLoading && (
        <div className="event-modal-backdrop">
          <div className="event-loading-panel">
            <RefreshCw size={22} className="spin" />
            <span>Retrieving event details...</span>
          </div>
        </div>
      )}

      {selectedEvent && (
        <EventDetails
          event={selectedEvent}
          onClose={() => setSelectedEvent(null)}
        />
      )}
    </div>
  );
}
