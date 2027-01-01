
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  Activity,
  AlertCircle,
  CheckCircle2,
  Clock3,
  Crosshair,
  FileSearch,
  Filter,
  LoaderCircle,
  Plus,
  RefreshCw,
  Search,
  ShieldAlert,
  Target,
  X,
} from "lucide-react";

import {
  addHuntEvidence,
  completeHunt,
  createHunt,
  executeHunt,
  getAlerts,
  getEvents,
  getHuntEvidence,
  getHunts,
} from "../services/api";

import "./ThreatHuntingPage.css";

const PAGE_SIZE = 8;

const initialHuntForm = {
  hypothesis_type: "brute_force",
  hypothesis: "",
  description: "",
  threshold: 5,
  time_window_hours: 24,
  created_by: "security_analyst",
};

function formatLabel(value) {
  return String(value || "")
    .replaceAll("_", " ")
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function formatDate(value) {
  if (!value) return "Unknown";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "Unknown" : date.toLocaleString();
}

function getErrorMessage(error) {
  const detail = error.response?.data?.detail;

  if (Array.isArray(detail)) {
    return detail.map((item) => item.msg).join(", ");
  }

  return detail || error.message || "An unexpected error occurred.";
}

function StatCard({ title, value, icon: Icon, description, accent }) {
  return (
    <div className="hunt-stat-card">
      <div className="hunt-stat-top">
        <span>{title}</span>
        <div className={`hunt-stat-icon ${accent}`}>
          <Icon size={19} />
        </div>
      </div>
      <strong>{value}</strong>
      <small>{description}</small>
    </div>
  );
}

function Modal({ title, subtitle, onClose, children }) {
  return (
    <div className="hunt-modal-backdrop" onMouseDown={onClose}>
      <section
        className="hunt-modal"
        role="dialog"
        aria-modal="true"
        aria-label={title}
        onMouseDown={(event) => event.stopPropagation()}
      >
        <div className="hunt-modal-header">
          <div>
            <h2>{title}</h2>
            {subtitle && <p>{subtitle}</p>}
          </div>
          <button
            type="button"
            className="hunt-icon-button"
            onClick={onClose}
            aria-label="Close modal"
          >
            <X size={19} />
          </button>
        </div>
        {children}
      </section>
    </div>
  );
}

function ThreatHuntingPage() {
  const [hunts, setHunts] = useState([]);
  const [selectedHunt, setSelectedHunt] = useState(null);
  const [evidence, setEvidence] = useState([]);
  const [events, setEvents] = useState([]);
  const [alerts, setAlerts] = useState([]);

  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");

  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("all");
  const [page, setPage] = useState(1);

  const [showCreateModal, setShowCreateModal] = useState(false);
  const [showEvidenceModal, setShowEvidenceModal] = useState(false);
  const [showCompleteModal, setShowCompleteModal] = useState(false);

  const [huntForm, setHuntForm] = useState(initialHuntForm);
  const [evidenceForm, setEvidenceForm] = useState({
    source_type: "event",
    source_id: "",
    notes: "",
  });
  const [conclusion, setConclusion] = useState("");

  const loadHunts = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const data = await getHunts();
      setHunts(Array.isArray(data) ? data : []);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setLoading(false);
    }
  }, []);

  const loadEvidence = useCallback(async (huntId) => {
    try {
      const data = await getHuntEvidence(huntId);
      setEvidence(Array.isArray(data) ? data : []);
    } catch (err) {
      setError(getErrorMessage(err));
      setEvidence([]);
    }
  }, []);

  const loadEvidenceSources = useCallback(async () => {
    try {
      const [eventData, alertData] = await Promise.all([
        getEvents(500),
        getAlerts(500),
      ]);

      setEvents(Array.isArray(eventData) ? eventData : []);
      setAlerts(Array.isArray(alertData) ? alertData : []);
    } catch (err) {
      setError(getErrorMessage(err));
    }
  }, []);

  useEffect(() => {
    loadHunts();
  }, [loadHunts]);

  useEffect(() => {
    if (selectedHunt) {
      loadEvidence(selectedHunt.id);
    }
  }, [selectedHunt?.id, loadEvidence]);

  const filteredHunts = useMemo(() => {
    const term = search.trim().toLowerCase();

    return hunts.filter((hunt) => {
      const matchesStatus =
        statusFilter === "all" || hunt.status === statusFilter;

      const matchesSearch =
        !term ||
        hunt.hypothesis?.toLowerCase().includes(term) ||
        hunt.description?.toLowerCase().includes(term) ||
        String(hunt.id).includes(term);

      return matchesStatus && matchesSearch;
    });
  }, [hunts, search, statusFilter]);

  const totalPages = Math.max(1, Math.ceil(filteredHunts.length / PAGE_SIZE));
  const currentPage = Math.min(page, totalPages);

  const visibleHunts = filteredHunts.slice(
    (currentPage - 1) * PAGE_SIZE,
    currentPage * PAGE_SIZE,
  );

  const stats = useMemo(
    () => ({
      total: hunts.length,
      planned: hunts.filter((hunt) => hunt.status === "planned").length,
      running: hunts.filter((hunt) => hunt.status === "running").length,
      completed: hunts.filter((hunt) => hunt.status === "completed").length,
    }),
    [hunts],
  );

  function showMessage(message) {
    setNotice(message);
    setError("");
  }

  async function handleCreateHunt(event) {
    event.preventDefault();
    setActionLoading(true);
    setError("");

    try {
      const created = await createHunt({
        ...huntForm,
        threshold: Number(huntForm.threshold),
        time_window_hours: Number(huntForm.time_window_hours),
      });

      await loadHunts();
      setSelectedHunt(created);
      setHuntForm(initialHuntForm);
      setShowCreateModal(false);
      showMessage(`Hunt #${created.id} created successfully.`);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setActionLoading(false);
    }
  }

  async function handleExecuteHunt() {
    if (!selectedHunt) return;

    setActionLoading(true);
    setError("");
    setNotice("");

    try {
      const result = await executeHunt(selectedHunt.id);

      await loadHunts();
      await loadEvidence(selectedHunt.id);

      setSelectedHunt((current) =>
        current ? { ...current, status: result.status } : current,
      );

      showMessage(
        result.message ||
          `Hunt executed. ${result.events_matched ?? 0} events matched.`,
      );
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setActionLoading(false);
    }
  }

  async function handleOpenEvidenceModal() {
    setEvidenceForm({
      source_type: "event",
      source_id: "",
      notes: "",
    });

    await loadEvidenceSources();
    setShowEvidenceModal(true);
  }

  async function handleAddEvidence(event) {
    event.preventDefault();

    if (!selectedHunt || !evidenceForm.source_id) return;

    setActionLoading(true);
    setError("");

    try {
      const payload = {
        event_id:
          evidenceForm.source_type === "event"
            ? Number(evidenceForm.source_id)
            : null,
        alert_id:
          evidenceForm.source_type === "alert"
            ? Number(evidenceForm.source_id)
            : null,
        notes: evidenceForm.notes.trim() || null,
      };

      await addHuntEvidence(selectedHunt.id, payload);
      await loadEvidence(selectedHunt.id);

      setShowEvidenceModal(false);
      showMessage("Evidence added to the investigation.");
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setActionLoading(false);
    }
  }

  async function handleCompleteHunt(event) {
    event.preventDefault();

    if (!selectedHunt) return;

    setActionLoading(true);
    setError("");

    try {
      const updated = await completeHunt(
        selectedHunt.id,
        conclusion.trim(),
      );

      setSelectedHunt(updated);
      setHunts((current) =>
        current.map((hunt) =>
          hunt.id === updated.id ? updated : hunt,
        ),
      );

      setShowCompleteModal(false);
      setConclusion("");
      showMessage(`Hunt #${updated.id} completed.`);
    } catch (err) {
      setError(getErrorMessage(err));
    } finally {
      setActionLoading(false);
    }
  }

  function selectHunt(hunt) {
    setSelectedHunt(hunt);
    setNotice("");
    setError("");
  }

  return (
    <div className="hunt-page">
      <section className="hunt-page-heading">
        <div>
          <div className="hunt-eyebrow">
            <span className="hunt-live-dot" />
            PROACTIVE THREAT DETECTION
          </div>
          <h1>Threat Hunting</h1>
          <p>
            Investigate suspicious activity through hypothesis-driven
            searches, evidence collection and analyst conclusions.
          </p>
        </div>

        <div className="hunt-heading-actions">
          <button
            type="button"
            className="hunt-secondary-button"
            onClick={loadHunts}
            disabled={loading}
          >
            <RefreshCw size={16} className={loading ? "hunt-spin" : ""} />
            Refresh
          </button>

          <button
            type="button"
            className="hunt-primary-button"
            onClick={() => setShowCreateModal(true)}
          >
            <Plus size={17} />
            New Hunt
          </button>
        </div>
      </section>

      {error && (
        <div className="hunt-alert hunt-alert-error">
          <AlertCircle size={18} />
          <span>{error}</span>
          <button type="button" onClick={() => setError("")}>
            <X size={16} />
          </button>
        </div>
      )}

      {notice && (
        <div className="hunt-alert hunt-alert-success">
          <CheckCircle2 size={18} />
          <span>{notice}</span>
          <button type="button" onClick={() => setNotice("")}>
            <X size={16} />
          </button>
        </div>
      )}

      <section className="hunt-stats-grid">
        <StatCard
          title="Total Hunts"
          value={stats.total}
          icon={Crosshair}
          description="All investigations"
          accent="cyan"
        />
        <StatCard
          title="Planned"
          value={stats.planned}
          icon={Clock3}
          description="Awaiting execution"
          accent="blue"
        />
        <StatCard
          title="Running"
          value={stats.running}
          icon={Activity}
          description="Active investigations"
          accent="orange"
        />
        <StatCard
          title="Completed"
          value={stats.completed}
          icon={CheckCircle2}
          description="Closed investigations"
          accent="green"
        />
      </section>

      <section className="hunt-workspace">
        <div className="hunt-list-panel">
          <div className="hunt-panel-heading">
            <div>
              <h2>Investigations</h2>
              <p>Threat hunting case register</p>
            </div>
            <span className="hunt-count">{filteredHunts.length}</span>
          </div>

          <div className="hunt-filters">
            <div className="hunt-search">
              <Search size={16} />
              <input
                value={search}
                onChange={(event) => {
                  setSearch(event.target.value);
                  setPage(1);
                }}
                placeholder="Search investigations..."
              />
            </div>

            <div className="hunt-filter-select">
              <Filter size={15} />
              <select
                value={statusFilter}
                onChange={(event) => {
                  setStatusFilter(event.target.value);
                  setPage(1);
                }}
              >
                <option value="all">All statuses</option>
                <option value="planned">Planned</option>
                <option value="running">Running</option>
                <option value="completed">Completed</option>
              </select>
            </div>
          </div>

          <div className="hunt-list">
            {loading ? (
              <div className="hunt-empty-state">
                <LoaderCircle className="hunt-spin" size={25} />
                <span>Loading investigations...</span>
              </div>
            ) : visibleHunts.length === 0 ? (
              <div className="hunt-empty-state">
                <Crosshair size={27} />
                <strong>No investigations found</strong>
                <span>Create a hunt to begin investigating.</span>
              </div>
            ) : (
              visibleHunts.map((hunt) => (
                <button
                  type="button"
                  key={hunt.id}
                  className={`hunt-list-item ${
                    selectedHunt?.id === hunt.id ? "selected" : ""
                  }`}
                  onClick={() => selectHunt(hunt)}
                >
                  <div className="hunt-list-item-top">
                    <span className="hunt-id">HUNT-{hunt.id}</span>
                    <span className={`hunt-status ${hunt.status}`}>
                      {formatLabel(hunt.status)}
                    </span>
                  </div>

                  <strong>{hunt.hypothesis}</strong>

                  <span className="hunt-list-description">
                    {hunt.description}
                  </span>

                  <div className="hunt-list-meta">
                    <span>{formatLabel(hunt.hypothesis_type)}</span>
                    <span>{formatDate(hunt.created_at)}</span>
                  </div>
                </button>
              ))
            )}
          </div>

          <div className="hunt-pagination">
            <span>
              Page {currentPage} of {totalPages}
            </span>
            <div>
              <button
                type="button"
                disabled={currentPage <= 1}
                onClick={() => setPage((value) => value - 1)}
              >
                Previous
              </button>
              <button
                type="button"
                disabled={currentPage >= totalPages}
                onClick={() => setPage((value) => value + 1)}
              >
                Next
              </button>
            </div>
          </div>
        </div>

        <div className="hunt-detail-panel">
          {!selectedHunt ? (
            <div className="hunt-detail-empty">
              <div className="hunt-detail-empty-icon">
                <Target size={30} />
              </div>
              <h2>Select an investigation</h2>
              <p>
                Choose a hunt from the investigation register to inspect
                its hypothesis, execute it and manage evidence.
              </p>
            </div>
          ) : (
            <>
              <div className="hunt-detail-header">
                <div>
                  <div className="hunt-detail-id">
                    HUNT-{selectedHunt.id}
                  </div>
                  <h2>{selectedHunt.hypothesis}</h2>
                  <p>{selectedHunt.description}</p>
                </div>

                <span className={`hunt-status ${selectedHunt.status}`}>
                  {formatLabel(selectedHunt.status)}
                </span>
              </div>

              <div className="hunt-detail-actions">
                <button
                  type="button"
                  className="hunt-primary-button"
                  onClick={handleExecuteHunt}
                  disabled={
                    actionLoading || selectedHunt.status === "completed"
                  }
                >
                  {actionLoading ? (
                    <LoaderCircle size={16} className="hunt-spin" />
                  ) : (
                    <Crosshair size={16} />
                  )}
                  Execute Hunt
                </button>

                <button
                  type="button"
                  className="hunt-secondary-button"
                  onClick={handleOpenEvidenceModal}
                  disabled={
                    actionLoading || selectedHunt.status === "completed"
                  }
                >
                  <Plus size={16} />
                  Add Evidence
                </button>

                <button
                  type="button"
                  className="hunt-complete-button"
                  onClick={() => setShowCompleteModal(true)}
                  disabled={
                    actionLoading || selectedHunt.status === "completed"
                  }
                >
                  <CheckCircle2 size={16} />
                  Complete
                </button>
              </div>

              <div className="hunt-detail-grid">
                <div>
                  <span>Hypothesis Type</span>
                  <strong>{formatLabel(selectedHunt.hypothesis_type)}</strong>
                </div>
                <div>
                  <span>Detection Threshold</span>
                  <strong>{selectedHunt.threshold}</strong>
                </div>
                <div>
                  <span>Time Window</span>
                  <strong>{selectedHunt.time_window_hours} hours</strong>
                </div>
                <div>
                  <span>Created By</span>
                  <strong>{selectedHunt.created_by}</strong>
                </div>
                <div>
                  <span>Created At</span>
                  <strong>{formatDate(selectedHunt.created_at)}</strong>
                </div>
                <div>
                  <span>Last Updated</span>
                  <strong>{formatDate(selectedHunt.updated_at)}</strong>
                </div>
              </div>

              {selectedHunt.conclusion && (
                <div className="hunt-conclusion">
                  <h3>Analyst Conclusion</h3>
                  <p>{selectedHunt.conclusion}</p>
                  {selectedHunt.completed_at && (
                    <small>
                      Completed: {formatDate(selectedHunt.completed_at)}
                    </small>
                  )}
                </div>
              )}

              <div className="hunt-evidence-section">
                <div className="hunt-section-heading">
                  <div>
                    <h3>Investigation Evidence</h3>
                    <p>
                      Events and alerts associated with this investigation.
                    </p>
                  </div>
                  <span className="hunt-count">{evidence.length}</span>
                </div>

                {evidence.length === 0 ? (
                  <div className="hunt-evidence-empty">
                    <FileSearch size={24} />
                    <span>No evidence collected yet.</span>
                    <small>
                      Execute the hunt or manually attach an event or alert.
                    </small>
                  </div>
                ) : (
                  <div className="hunt-evidence-list">
                    {evidence.map((item) => (
                      <div className="hunt-evidence-item" key={item.id}>
                        <div className="hunt-evidence-icon">
                          {item.evidence_type === "security_alert" ? (
                            <ShieldAlert size={18} />
                          ) : (
                            <Activity size={18} />
                          )}
                        </div>

                        <div className="hunt-evidence-info">
                          <strong>
                            {formatLabel(item.evidence_type)}
                          </strong>
                          <span>
                            {item.event_id
                              ? `Event #${item.event_id}`
                              : `Alert #${item.alert_id}`}
                          </span>
                          {item.notes && <p>{item.notes}</p>}
                          <small>{formatDate(item.added_at)}</small>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </>
          )}
        </div>
      </section>

      {showCreateModal && (
        <Modal
          title="Create Threat Hunt"
          subtitle="Define an investigation hypothesis and its detection parameters."
          onClose={() => setShowCreateModal(false)}
        >
          <form className="hunt-form" onSubmit={handleCreateHunt}>
            <label>
              Hypothesis Type
              <select
                value={huntForm.hypothesis_type}
                onChange={(event) =>
                  setHuntForm({
                    ...huntForm,
                    hypothesis_type: event.target.value,
                  })
                }
              >
                <option value="brute_force">Brute Force Activity</option>
                <option value="suspicious_powershell">
                  Suspicious PowerShell Execution
                </option>
              </select>
            </label>

            <label>
              Investigation Hypothesis
              <input
                required
                minLength={5}
                maxLength={500}
                value={huntForm.hypothesis}
                onChange={(event) =>
                  setHuntForm({
                    ...huntForm,
                    hypothesis: event.target.value,
                  })
                }
                placeholder="Example: Identify repeated authentication failures..."
              />
            </label>

            <label>
              Description
              <textarea
                required
                minLength={5}
                value={huntForm.description}
                onChange={(event) =>
                  setHuntForm({
                    ...huntForm,
                    description: event.target.value,
                  })
                }
                placeholder="Describe the objective and investigation scope..."
                rows={3}
              />
            </label>

            <div className="hunt-form-row">
              <label>
                Threshold
                <input
                  type="number"
                  min="2"
                  max="1000"
                  required
                  value={huntForm.threshold}
                  onChange={(event) =>
                    setHuntForm({
                      ...huntForm,
                      threshold: event.target.value,
                    })
                  }
                />
              </label>

              <label>
                Time Window (hours)
                <input
                  type="number"
                  min="1"
                  max="720"
                  required
                  value={huntForm.time_window_hours}
                  onChange={(event) =>
                    setHuntForm({
                      ...huntForm,
                      time_window_hours: event.target.value,
                    })
                  }
                />
              </label>
            </div>

            <label>
              Analyst
              <input
                maxLength={255}
                value={huntForm.created_by}
                onChange={(event) =>
                  setHuntForm({
                    ...huntForm,
                    created_by: event.target.value,
                  })
                }
              />
            </label>

            <div className="hunt-form-actions">
              <button
                type="button"
                className="hunt-secondary-button"
                onClick={() => setShowCreateModal(false)}
              >
                Cancel
              </button>
              <button
                type="submit"
                className="hunt-primary-button"
                disabled={actionLoading}
              >
                {actionLoading && (
                  <LoaderCircle size={16} className="hunt-spin" />
                )}
                Create Investigation
              </button>
            </div>
          </form>
        </Modal>
      )}

      {showEvidenceModal && (
        <Modal
          title="Add Investigation Evidence"
          subtitle={`Attach evidence to HUNT-${selectedHunt?.id}.`}
          onClose={() => setShowEvidenceModal(false)}
        >
          <form className="hunt-form" onSubmit={handleAddEvidence}>
            <label>
              Evidence Source
              <select
                value={evidenceForm.source_type}
                onChange={(event) =>
                  setEvidenceForm({
                    ...evidenceForm,
                    source_type: event.target.value,
                    source_id: "",
                  })
                }
              >
                <option value="event">Security Event</option>
                <option value="alert">Security Alert</option>
              </select>
            </label>

            <label>
              Select Record
              <select
                required
                value={evidenceForm.source_id}
                onChange={(event) =>
                  setEvidenceForm({
                    ...evidenceForm,
                    source_id: event.target.value,
                  })
                }
              >
                <option value="">Select a record</option>
                {(evidenceForm.source_type === "event" ? events : alerts).map(
                  (item) => (
                    <option key={item.id} value={item.id}>
                      #{item.id} -{" "}
                      {evidenceForm.source_type === "event"
                        ? `${formatLabel(item.event_type)} | ${item.hostname || item.source || "Unknown source"}`
                        : `${item.title || item.rule_name} | ${formatLabel(item.severity)}`}
                    </option>
                  ),
                )}
              </select>
            </label>

            <label>
              Analyst Notes
              <textarea
                rows={3}
                value={evidenceForm.notes}
                onChange={(event) =>
                  setEvidenceForm({
                    ...evidenceForm,
                    notes: event.target.value,
                  })
                }
                placeholder="Explain why this record is relevant..."
              />
            </label>

            <div className="hunt-form-actions">
              <button
                type="button"
                className="hunt-secondary-button"
                onClick={() => setShowEvidenceModal(false)}
              >
                Cancel
              </button>
              <button
                type="submit"
                className="hunt-primary-button"
                disabled={actionLoading || !evidenceForm.source_id}
              >
                {actionLoading && (
                  <LoaderCircle size={16} className="hunt-spin" />
                )}
                Attach Evidence
              </button>
            </div>
          </form>
        </Modal>
      )}

      {showCompleteModal && (
        <Modal
          title="Complete Investigation"
          subtitle="Record the analyst's final assessment."
          onClose={() => setShowCompleteModal(false)}
        >
          <form className="hunt-form" onSubmit={handleCompleteHunt}>
            <label>
              Investigation Conclusion
              <textarea
                required
                minLength={5}
                rows={5}
                value={conclusion}
                onChange={(event) => setConclusion(event.target.value)}
                placeholder="Summarize findings, evidence and final assessment..."
              />
            </label>

            <div className="hunt-form-actions">
              <button
                type="button"
                className="hunt-secondary-button"
                onClick={() => setShowCompleteModal(false)}
              >
                Cancel
              </button>
              <button
                type="submit"
                className="hunt-primary-button"
                disabled={actionLoading || conclusion.trim().length < 5}
              >
                {actionLoading && (
                  <LoaderCircle size={16} className="hunt-spin" />
                )}
                Complete Investigation
              </button>
            </div>
          </form>
        </Modal>
      )}
    </div>
  );
}

export default ThreatHuntingPage;
