
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Activity,
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Clock3,
  FilePlus2,
  Link2,
  LoaderCircle,
  Plus,
  RefreshCw,
  Search,
  ShieldAlert,
  UserRound,
  X,
} from "lucide-react";

import {
  addIncidentNote,
  assignIncident,
  createIncident,
  getAlerts,
  getIncident,
  getIncidentActivities,
  getIncidentAlerts,
  getIncidents,
  linkAlertToIncident,
  updateIncidentStatus,
} from "../services/api";

import "./IncidentsPage.css";

const STATUS_TRANSITIONS = {
  open: ["investigating"],
  investigating: ["contained", "resolved"],
  contained: ["investigating", "resolved"],
  resolved: ["closed", "investigating"],
  closed: [],
};

const initialCreateForm = {
  title: "",
  description: "",
  severity: "medium",
  priority: "medium",
  created_by: "security_analyst",
};

function label(value) {
  return String(value || "unknown")
    .replaceAll("_", " ")
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function dateTime(value) {
  if (!value) return "Not recorded";
  const date = new Date(value);
  return Number.isNaN(date.getTime())
    ? "Not recorded"
    : date.toLocaleString();
}

function errorMessage(error) {
  const detail = error.response?.data?.detail;
  if (Array.isArray(detail)) {
    return detail.map((item) => item.msg).join(", ");
  }
  return detail || error.message || "Request failed.";
}

function Modal({ title, subtitle, onClose, children }) {
  return (
    <div className="incident-modal-backdrop" onMouseDown={onClose}>
      <section
        className="incident-modal"
        role="dialog"
        aria-modal="true"
        aria-label={title}
        onMouseDown={(event) => event.stopPropagation()}
      >
        <header className="incident-modal-header">
          <div>
            <h2>{title}</h2>
            {subtitle && <p>{subtitle}</p>}
          </div>
          <button
            type="button"
            className="incident-icon-button"
            onClick={onClose}
            aria-label="Close"
          >
            <X size={18} />
          </button>
        </header>
        {children}
      </section>
    </div>
  );
}

function StatCard({ title, value, icon: Icon, tone }) {
  return (
    <div className="incident-stat-card">
      <div className="incident-stat-heading">
        <span>{title}</span>
        <div className={`incident-stat-icon ${tone}`}>
          <Icon size={18} />
        </div>
      </div>
      <strong>{value}</strong>
    </div>
  );
}

function IncidentsPage() {
  const [incidents, setIncidents] = useState([]);
  const [selectedIncident, setSelectedIncident] = useState(null);
  const [activities, setActivities] = useState([]);
  const [linkedAlerts, setLinkedAlerts] = useState([]);
  const [availableAlerts, setAvailableAlerts] = useState([]);

  const [loading, setLoading] = useState(true);
  const [detailLoading, setDetailLoading] = useState(false);
  const [actionLoading, setActionLoading] = useState(false);

  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [severityFilter, setSeverityFilter] = useState("all");

  const [showCreate, setShowCreate] = useState(false);
  const [showAssign, setShowAssign] = useState(false);
  const [showNote, setShowNote] = useState(false);
  const [showStatus, setShowStatus] = useState(false);
  const [showLinkAlert, setShowLinkAlert] = useState(false);

  const [createForm, setCreateForm] = useState(initialCreateForm);
  const [assignee, setAssignee] = useState("");
  const [note, setNote] = useState("");
  const [nextStatus, setNextStatus] = useState("");
  const [resolution, setResolution] = useState("");
  const [alertId, setAlertId] = useState("");

  const loadIncidents = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const data = await getIncidents();
      setIncidents(Array.isArray(data) ? data : []);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setLoading(false);
    }
  }, []);

  const loadIncidentDetails = useCallback(async (incidentId) => {
    setDetailLoading(true);
    setError("");

    try {
      const [incident, activityData, linkData, alertData] =
        await Promise.all([
          getIncident(incidentId),
          getIncidentActivities(incidentId),
          getIncidentAlerts(incidentId),
          getAlerts(500),
        ]);

      const allAlerts = Array.isArray(alertData) ? alertData : [];
      const links = Array.isArray(linkData) ? linkData : [];

      const linkedIds = new Set(links.map((item) => item.alert_id));

      setSelectedIncident(incident);
      setActivities(Array.isArray(activityData) ? activityData : []);
      setLinkedAlerts(
        links.map((link) => ({
          ...link,
          alert: allAlerts.find((alert) => alert.id === link.alert_id) || null,
        })),
      );
      setAvailableAlerts(allAlerts.filter((alert) => !linkedIds.has(alert.id)));
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setDetailLoading(false);
    }
  }, []);

  useEffect(() => {
    loadIncidents();
  }, [loadIncidents]);

  const filteredIncidents = useMemo(() => {
    const term = search.trim().toLowerCase();

    return incidents.filter((incident) => {
      const matchesSearch =
        !term ||
        incident.title?.toLowerCase().includes(term) ||
        incident.description?.toLowerCase().includes(term) ||
        String(incident.id).includes(term) ||
        incident.assigned_to?.toLowerCase().includes(term);

      const matchesStatus =
        statusFilter === "all" || incident.status === statusFilter;

      const matchesSeverity =
        severityFilter === "all" || incident.severity === severityFilter;

      return matchesSearch && matchesStatus && matchesSeverity;
    });
  }, [incidents, search, statusFilter, severityFilter]);

  const stats = useMemo(
    () => ({
      total: incidents.length,
      open: incidents.filter((item) => item.status === "open").length,
      investigating: incidents.filter(
        (item) => item.status === "investigating",
      ).length,
      critical: incidents.filter((item) => item.severity === "critical").length,
    }),
    [incidents],
  );

  function announce(message) {
    setNotice(message);
    setError("");
  }

  async function refreshSelected(incidentId = selectedIncident?.id) {
    if (!incidentId) return;
    await loadIncidentDetails(incidentId);
    await loadIncidents();
  }

  async function handleCreate(event) {
    event.preventDefault();
    setActionLoading(true);
    setError("");

    try {
      const created = await createIncident(createForm);
      setShowCreate(false);
      setCreateForm(initialCreateForm);
      await loadIncidents();
      await loadIncidentDetails(created.id);
      announce(`Incident INC-${created.id} created.`);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setActionLoading(false);
    }
  }

  async function handleAssign(event) {
    event.preventDefault();
    if (!selectedIncident || assignee.trim().length < 2) return;

    setActionLoading(true);
    setError("");

    try {
      await assignIncident(selectedIncident.id, {
        assigned_to: assignee.trim(),
        performed_by: "security_analyst",
      });

      setShowAssign(false);
      await refreshSelected();
      announce(`Incident assigned to ${assignee.trim()}.`);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setActionLoading(false);
    }
  }

  async function handleStatusUpdate(event) {
    event.preventDefault();
    if (!selectedIncident || !nextStatus) return;

    setActionLoading(true);
    setError("");

    try {
      const payload = {
        status: nextStatus,
        performed_by: "security_analyst",
      };

      if (nextStatus === "resolved") {
        payload.resolution = resolution.trim();
      }

      await updateIncidentStatus(selectedIncident.id, payload);
      setShowStatus(false);
      setResolution("");
      await refreshSelected();
      announce(`Incident status changed to ${label(nextStatus)}.`);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setActionLoading(false);
    }
  }

  async function handleAddNote(event) {
    event.preventDefault();
    if (!selectedIncident || note.trim().length < 3) return;

    setActionLoading(true);
    setError("");

    try {
      await addIncidentNote(selectedIncident.id, {
        note: note.trim(),
        performed_by: "security_analyst",
      });

      setShowNote(false);
      setNote("");
      await refreshSelected();
      announce("Investigation note added.");
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setActionLoading(false);
    }
  }

  async function handleOpenLinkAlert() {
    if (!selectedIncident) return;

    setActionLoading(true);
    setError("");

    try {
      const [linkData, alertData] = await Promise.all([
        getIncidentAlerts(selectedIncident.id),
        getAlerts(500),
      ]);

      const linkedIds = new Set(
        (Array.isArray(linkData) ? linkData : []).map(
          (item) => item.alert_id,
        ),
      );

      setAvailableAlerts(
        (Array.isArray(alertData) ? alertData : []).filter(
          (alert) => !linkedIds.has(alert.id),
        ),
      );

      setAlertId("");
      setShowLinkAlert(true);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setActionLoading(false);
    }
  }

  async function handleLinkAlert(event) {
    event.preventDefault();
    if (!selectedIncident || !alertId) return;

    setActionLoading(true);
    setError("");

    try {
      await linkAlertToIncident(selectedIncident.id, Number(alertId));
      setShowLinkAlert(false);
      setAlertId("");
      await refreshSelected();
      announce(`Alert #${alertId} linked to the incident.`);
    } catch (err) {
      setError(errorMessage(err));
    } finally {
      setActionLoading(false);
    }
  }

  function selectIncident(incident) {
    setNotice("");
    setError("");
    loadIncidentDetails(incident.id);
  }

  function openStatusModal() {
    const allowed = STATUS_TRANSITIONS[selectedIncident?.status] || [];
    setNextStatus(allowed[0] || "");
    setResolution("");
    setShowStatus(true);
  }

  const allowedTransitions = selectedIncident
    ? STATUS_TRANSITIONS[selectedIncident.status] || []
    : [];

  return (
    <div className="incidents-page">
      <section className="incidents-heading">
        <div>
          <div className="incidents-eyebrow">
            <span className="incidents-live-dot" />
            SECURITY OPERATIONS / RESPONSE
          </div>
          <h1>Incident Management</h1>
          <p>
            Track security incidents, coordinate response actions and
            maintain an auditable investigation history.
          </p>
        </div>

        <div className="incidents-heading-actions">
          <button
            type="button"
            className="incident-secondary-button"
            onClick={loadIncidents}
            disabled={loading}
          >
            <RefreshCw
              size={16}
              className={loading ? "incident-spin" : ""}
            />
            Refresh
          </button>
          <button
            type="button"
            className="incident-primary-button"
            onClick={() => setShowCreate(true)}
          >
            <Plus size={16} />
            New Incident
          </button>
        </div>
      </section>

      {error && (
        <div className="incident-message error">
          <AlertCircle size={17} />
          <span>{error}</span>
          <button type="button" onClick={() => setError("")}>
            <X size={15} />
          </button>
        </div>
      )}

      {notice && (
        <div className="incident-message success">
          <CheckCircle2 size={17} />
          <span>{notice}</span>
          <button type="button" onClick={() => setNotice("")}>
            <X size={15} />
          </button>
        </div>
      )}

      <section className="incident-stats-grid">
        <StatCard
          title="Total Incidents"
          value={stats.total}
          icon={ShieldAlert}
          tone="cyan"
        />
        <StatCard
          title="Open"
          value={stats.open}
          icon={AlertCircle}
          tone="blue"
        />
        <StatCard
          title="Investigating"
          value={stats.investigating}
          icon={Activity}
          tone="orange"
        />
        <StatCard
          title="Critical Severity"
          value={stats.critical}
          icon={AlertTriangle}
          tone="red"
        />
      </section>

      <section className="incidents-workspace">
        <div className="incidents-register">
          <div className="incident-panel-heading">
            <div>
              <h2>Incident Register</h2>
              <p>Recorded security incidents</p>
            </div>
            <span className="incident-count">{filteredIncidents.length}</span>
          </div>

          <div className="incident-filter-area">
            <div className="incident-search">
              <Search size={15} />
              <input
                value={search}
                onChange={(event) => setSearch(event.target.value)}
                placeholder="Search incidents..."
              />
            </div>

            <div className="incident-filter-row">
              <select
                value={statusFilter}
                onChange={(event) => setStatusFilter(event.target.value)}
                aria-label="Filter by status"
              >
                <option value="all">All statuses</option>
                <option value="open">Open</option>
                <option value="investigating">Investigating</option>
                <option value="contained">Contained</option>
                <option value="resolved">Resolved</option>
                <option value="closed">Closed</option>
              </select>

              <select
                value={severityFilter}
                onChange={(event) => setSeverityFilter(event.target.value)}
                aria-label="Filter by severity"
              >
                <option value="all">All severity</option>
                <option value="critical">Critical</option>
                <option value="high">High</option>
                <option value="medium">Medium</option>
                <option value="low">Low</option>
              </select>
            </div>
          </div>

          <div className="incident-register-list">
            {loading ? (
              <div className="incident-empty">
                <LoaderCircle size={24} className="incident-spin" />
                Loading incidents...
              </div>
            ) : filteredIncidents.length === 0 ? (
              <div className="incident-empty">
                <ShieldAlert size={27} />
                <strong>No incidents found</strong>
                <span>Try changing the filters or create an incident.</span>
              </div>
            ) : (
              filteredIncidents.map((incident) => (
                <button
                  type="button"
                  key={incident.id}
                  className={`incident-register-item ${
                    selectedIncident?.id === incident.id ? "selected" : ""
                  }`}
                  onClick={() => selectIncident(incident)}
                >
                  <div className="incident-register-top">
                    <span className="incident-reference">
                      INC-{incident.id}
                    </span>
                    <span
                      className={`incident-severity ${incident.severity}`}
                    >
                      {label(incident.severity)}
                    </span>
                  </div>

                  <strong>{incident.title}</strong>
                  <span className="incident-list-description">
                    {incident.description}
                  </span>

                  <div className="incident-register-bottom">
                    <span className={`incident-status ${incident.status}`}>
                      {label(incident.status)}
                    </span>
                    <span>{dateTime(incident.created_at)}</span>
                  </div>
                </button>
              ))
            )}
          </div>
        </div>

        <div className="incident-detail">
          {!selectedIncident ? (
            <div className="incident-detail-empty">
              <div className="incident-detail-empty-icon">
                <ShieldAlert size={30} />
              </div>
              <h2>Select an incident</h2>
              <p>
                Select a record from the incident register to inspect
                details, manage response and review its activity history.
              </p>
            </div>
          ) : detailLoading ? (
            <div className="incident-detail-empty">
              <LoaderCircle size={25} className="incident-spin" />
              <p>Loading incident details...</p>
            </div>
          ) : (
            <>
              <div className="incident-detail-header">
                <div>
                  <span className="incident-reference">
                    INCIDENT INC-{selectedIncident.id}
                  </span>
                  <h2>{selectedIncident.title}</h2>
                  <p>{selectedIncident.description}</p>
                </div>
                <span className={`incident-status ${selectedIncident.status}`}>
                  {label(selectedIncident.status)}
                </span>
              </div>

              <div className="incident-action-bar">
                <button
                  type="button"
                  className="incident-primary-button"
                  onClick={() => {
                    setAssignee(selectedIncident.assigned_to || "");
                    setShowAssign(true);
                  }}
                  disabled={selectedIncident.status === "closed"}
                >
                  <UserRound size={15} />
                  Assign
                </button>

                <button
                  type="button"
                  className="incident-secondary-button"
                  onClick={openStatusModal}
                  disabled={allowedTransitions.length === 0}
                >
                  <Activity size={15} />
                  Update Status
                </button>

                <button
                  type="button"
                  className="incident-secondary-button"
                  onClick={() => setShowNote(true)}
                  disabled={selectedIncident.status === "closed"}
                >
                  <FilePlus2 size={15} />
                  Add Note
                </button>
              </div>

              <div className="incident-metadata-grid">
                <div>
                  <span>Severity</span>
                  <strong className={`incident-severity-text ${selectedIncident.severity}`}>
                    {label(selectedIncident.severity)}
                  </strong>
                </div>
                <div>
                  <span>Priority</span>
                  <strong>{label(selectedIncident.priority)}</strong>
                </div>
                <div>
                  <span>Assigned To</span>
                  <strong>{selectedIncident.assigned_to || "Unassigned"}</strong>
                </div>
                <div>
                  <span>Created By</span>
                  <strong>{selectedIncident.created_by}</strong>
                </div>
                <div>
                  <span>Created At</span>
                  <strong>{dateTime(selectedIncident.created_at)}</strong>
                </div>
                <div>
                  <span>Last Updated</span>
                  <strong>{dateTime(selectedIncident.updated_at)}</strong>
                </div>
              </div>

              {selectedIncident.resolution && (
                <div className="incident-resolution">
                  <h3>Resolution Summary</h3>
                  <p>{selectedIncident.resolution}</p>
                  {selectedIncident.resolved_at && (
                    <small>
                      Resolved: {dateTime(selectedIncident.resolved_at)}
                    </small>
                  )}
                </div>
              )}

              <section className="incident-subsection">
                <div className="incident-subsection-heading">
                  <div>
                    <h3>Linked Security Alerts</h3>
                    <p>Detection records associated with this incident.</p>
                  </div>
                  <div className="incident-heading-tools">
                    <span className="incident-count">{linkedAlerts.length}</span>
                    <button
                      type="button"
                      className="incident-small-button"
                      onClick={handleOpenLinkAlert}
                      disabled={selectedIncident.status === "closed"}
                    >
                      <Link2 size={13} />
                      Link Alert
                    </button>
                  </div>
                </div>

                {linkedAlerts.length === 0 ? (
                  <div className="incident-inline-empty">
                    No security alerts linked to this incident.
                  </div>
                ) : (
                  <div className="incident-alert-list">
                    {linkedAlerts.map((link) => (
                      <div className="incident-alert-item" key={link.id}>
                        <div className="incident-alert-icon">
                          <AlertTriangle size={17} />
                        </div>
                        <div>
                          <strong>
                            {link.alert?.title || `Alert #${link.alert_id}`}
                          </strong>
                          <span>
                            Alert #{link.alert_id}
                            {link.alert?.severity
                              ? ` · ${label(link.alert.severity)}`
                              : ""}
                          </span>
                          {link.alert?.mitre_technique && (
                            <small>
                              MITRE: {link.alert.mitre_technique}
                            </small>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </section>

              <section className="incident-subsection">
                <div className="incident-subsection-heading">
                  <div>
                    <h3>Activity Timeline</h3>
                    <p>Auditable incident actions and analyst notes.</p>
                  </div>
                  <span className="incident-count">{activities.length}</span>
                </div>

                {activities.length === 0 ? (
                  <div className="incident-inline-empty">
                    No activity has been recorded.
                  </div>
                ) : (
                  <div className="incident-timeline">
                    {activities.map((item) => (
                      <div className="incident-timeline-item" key={item.id}>
                        <div className="incident-timeline-marker">
                          <Activity size={13} />
                        </div>
                        <div className="incident-timeline-content">
                          <div className="incident-timeline-top">
                            <strong>{label(item.action)}</strong>
                            <span>{dateTime(item.created_at)}</span>
                          </div>
                          <p>{item.details}</p>
                          <small>Performed by: {item.performed_by}</small>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            </>
          )}
        </div>
      </section>

      {showCreate && (
        <Modal
          title="Create Incident"
          subtitle="Register a security incident for investigation and response."
          onClose={() => setShowCreate(false)}
        >
          <form className="incident-form" onSubmit={handleCreate}>
            <label>
              Incident Title
              <input
                required
                minLength={5}
                maxLength={255}
                value={createForm.title}
                onChange={(event) =>
                  setCreateForm({ ...createForm, title: event.target.value })
                }
                placeholder="Describe the incident..."
              />
            </label>

            <label>
              Description
              <textarea
                required
                minLength={5}
                rows={4}
                value={createForm.description}
                onChange={(event) =>
                  setCreateForm({
                    ...createForm,
                    description: event.target.value,
                  })
                }
                placeholder="Provide relevant context and initial observations..."
              />
            </label>

            <div className="incident-form-row">
              <label>
                Severity
                <select
                  value={createForm.severity}
                  onChange={(event) =>
                    setCreateForm({
                      ...createForm,
                      severity: event.target.value,
                    })
                  }
                >
                  <option value="critical">Critical</option>
                  <option value="high">High</option>
                  <option value="medium">Medium</option>
                  <option value="low">Low</option>
                </select>
              </label>

              <label>
                Priority
                <select
                  value={createForm.priority}
                  onChange={(event) =>
                    setCreateForm({
                      ...createForm,
                      priority: event.target.value,
                    })
                  }
                >
                  <option value="critical">Critical</option>
                  <option value="high">High</option>
                  <option value="medium">Medium</option>
                  <option value="low">Low</option>
                </select>
              </label>
            </div>

            <label>
              Created By
              <input
                maxLength={255}
                value={createForm.created_by}
                onChange={(event) =>
                  setCreateForm({
                    ...createForm,
                    created_by: event.target.value,
                  })
                }
              />
            </label>

            <div className="incident-form-actions">
              <button
                type="button"
                className="incident-secondary-button"
                onClick={() => setShowCreate(false)}
              >
                Cancel
              </button>
              <button
                type="submit"
                className="incident-primary-button"
                disabled={actionLoading}
              >
                {actionLoading && (
                  <LoaderCircle size={15} className="incident-spin" />
                )}
                Create Incident
              </button>
            </div>
          </form>
        </Modal>
      )}

      {showAssign && (
        <Modal
          title="Assign Incident"
          subtitle={`Assign INC-${selectedIncident?.id} to an analyst.`}
          onClose={() => setShowAssign(false)}
        >
          <form className="incident-form" onSubmit={handleAssign}>
            <label>
              Analyst / Team
              <input
                required
                minLength={2}
                maxLength={255}
                value={assignee}
                onChange={(event) => setAssignee(event.target.value)}
                placeholder="Enter analyst or team name..."
              />
            </label>
            <div className="incident-form-actions">
              <button
                type="button"
                className="incident-secondary-button"
                onClick={() => setShowAssign(false)}
              >
                Cancel
              </button>
              <button
                type="submit"
                className="incident-primary-button"
                disabled={actionLoading || assignee.trim().length < 2}
              >
                Assign Incident
              </button>
            </div>
          </form>
        </Modal>
      )}

      {showStatus && (
        <Modal
          title="Update Incident Status"
          subtitle={`Current status: ${label(selectedIncident?.status)}`}
          onClose={() => setShowStatus(false)}
        >
          <form className="incident-form" onSubmit={handleStatusUpdate}>
            <label>
              Next Status
              <select
                required
                value={nextStatus}
                onChange={(event) => setNextStatus(event.target.value)}
              >
                {allowedTransitions.map((status) => (
                  <option key={status} value={status}>
                    {label(status)}
                  </option>
                ))}
              </select>
            </label>

            {nextStatus === "resolved" && (
              <label>
                Resolution Summary
                <textarea
                  required
                  minLength={5}
                  rows={4}
                  value={resolution}
                  onChange={(event) => setResolution(event.target.value)}
                  placeholder="Document the resolution and remediation..."
                />
              </label>
            )}

            <div className="incident-form-actions">
              <button
                type="button"
                className="incident-secondary-button"
                onClick={() => setShowStatus(false)}
              >
                Cancel
              </button>
              <button
                type="submit"
                className="incident-primary-button"
                disabled={
                  actionLoading ||
                  !nextStatus ||
                  (nextStatus === "resolved" && resolution.trim().length < 5)
                }
              >
                Update Status
              </button>
            </div>
          </form>
        </Modal>
      )}

      {showNote && (
        <Modal
          title="Add Investigation Note"
          subtitle={`Add an auditable note to INC-${selectedIncident?.id}.`}
          onClose={() => setShowNote(false)}
        >
          <form className="incident-form" onSubmit={handleAddNote}>
            <label>
              Investigation Note
              <textarea
                required
                minLength={3}
                rows={5}
                value={note}
                onChange={(event) => setNote(event.target.value)}
                placeholder="Record findings, actions or observations..."
              />
            </label>
            <div className="incident-form-actions">
              <button
                type="button"
                className="incident-secondary-button"
                onClick={() => setShowNote(false)}
              >
                Cancel
              </button>
              <button
                type="submit"
                className="incident-primary-button"
                disabled={actionLoading || note.trim().length < 3}
              >
                Add Note
              </button>
            </div>
          </form>
        </Modal>
      )}

      {showLinkAlert && (
        <Modal
          title="Link Security Alert"
          subtitle={`Attach an existing alert to INC-${selectedIncident?.id}.`}
          onClose={() => setShowLinkAlert(false)}
        >
          <form className="incident-form" onSubmit={handleLinkAlert}>
            <label>
              Available Security Alert
              <select
                required
                value={alertId}
                onChange={(event) => setAlertId(event.target.value)}
              >
                <option value="">Select an alert</option>
                {availableAlerts.map((alert) => (
                  <option key={alert.id} value={alert.id}>
                    #{alert.id} · {alert.title || alert.rule_name} ·{" "}
                    {label(alert.severity)}
                  </option>
                ))}
              </select>
            </label>

            {availableAlerts.length === 0 && (
              <p className="incident-form-hint">
                No unlinked alerts are currently available.
              </p>
            )}

            <div className="incident-form-actions">
              <button
                type="button"
                className="incident-secondary-button"
                onClick={() => setShowLinkAlert(false)}
              >
                Cancel
              </button>
              <button
                type="submit"
                className="incident-primary-button"
                disabled={actionLoading || !alertId}
              >
                Link Alert
              </button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}

export default IncidentsPage;
