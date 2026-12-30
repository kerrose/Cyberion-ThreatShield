import { useCallback, useEffect, useMemo, useState } from "react";
import {
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  Clock3,
  Crosshair,
  Filter,
  LoaderCircle,
  Play,
  RefreshCw,
  Search,
  ShieldAlert,
  X,
} from "lucide-react";
import { getAlert, getAlerts, runDetections } from "../services/api";
import "./DetectionsPage.css";

const PAGE_SIZE = 10;

function formatDate(value) {
  if (!value) return "Unknown";
  const date = new Date(value);
  return Number.isNaN(date.getTime()) ? "Unknown" : date.toLocaleString();
}

function label(value) {
  if (!value) return "Not mapped";
  return String(value).replaceAll("_", " ");
}

function StatCard({ icon: Icon, label: title, value, tone }) {
  return (
    <div className="detection-stat-card">
      <div className={`detection-stat-icon ${tone}`}><Icon size={19} /></div>
      <div><span>{title}</span><strong>{value}</strong></div>
    </div>
  );
}

function AlertDetails({ alert, onClose }) {
  if (!alert) return null;

  return (
    <div className="detection-modal-backdrop" onMouseDown={onClose}>
      <section
        className="detection-detail-modal"
        role="dialog"
        aria-modal="true"
        aria-labelledby="detection-detail-title"
        onMouseDown={(event) => event.stopPropagation()}
      >
        <div className="detection-detail-header">
          <div>
            <span className="detection-eyebrow">ALERT INVESTIGATION · #{alert.id}</span>
            <h2 id="detection-detail-title">{alert.title}</h2>
          </div>
          <button className="detection-icon-button" onClick={onClose} aria-label="Close details"><X size={19} /></button>
        </div>
        <div className="detection-detail-badges">
          <span className={`severity-pill ${String(alert.severity).toLowerCase()}`}>{label(alert.severity)}</span>
          <span className={`status-pill ${String(alert.status).toLowerCase()}`}>{label(alert.status)}</span>
        </div>
        <p className="detection-detail-description">{alert.description || "No description provided."}</p>
        <div className="detection-detail-grid">
          <div><span>Detection rule</span><strong>{alert.rule_name || "Unknown"}</strong></div>
          <div><span>Rule ID</span><strong>{alert.rule_id || "Unknown"}</strong></div>
          <div><span>Associated event</span><strong>{alert.event_id ?? "Not linked"}</strong></div>
          <div><span>Created</span><strong>{formatDate(alert.created_at)}</strong></div>
          <div><span>Username</span><strong>{alert.username || "Not available"}</strong></div>
          <div><span>Source IP</span><strong>{alert.source_ip || "Not available"}</strong></div>
          <div><span>MITRE tactic</span><strong>{alert.mitre_tactic || "Not mapped"}</strong></div>
          <div><span>MITRE technique</span><strong>{alert.mitre_technique || "Not mapped"}</strong></div>
        </div>
      </section>
    </div>
  );
}

export default function DetectionsPage() {
  const [alerts, setAlerts] = useState([]);
  const [loading, setLoading] = useState(true);
  const [running, setRunning] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [execution, setExecution] = useState(null);
  const [search, setSearch] = useState("");
  const [severityFilter, setSeverityFilter] = useState("all");
  const [statusFilter, setStatusFilter] = useState("all");
  const [page, setPage] = useState(1);
  const [selectedAlert, setSelectedAlert] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);

  const loadAlerts = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      const data = await getAlerts(500);
      setAlerts(Array.isArray(data) ? data : []);
    } catch (err) {
      setError(err.response?.data?.detail || err.message || "Unable to load alerts.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAlerts();
  }, [loadAlerts]);

  const counts = useMemo(() => ({
    total: alerts.length,
    critical: alerts.filter((item) => item.severity?.toLowerCase() === "critical").length,
    high: alerts.filter((item) => item.severity?.toLowerCase() === "high").length,
    open: alerts.filter((item) => item.status?.toLowerCase() === "open").length,
  }), [alerts]);

  const filteredAlerts = useMemo(() => {
    const query = search.trim().toLowerCase();
    return alerts.filter((alert) => {
      const matchesSearch = !query || [
        alert.id, alert.rule_id, alert.rule_name, alert.title, alert.description,
        alert.username, alert.source_ip, alert.mitre_tactic, alert.mitre_technique,
      ].some((value) => String(value ?? "").toLowerCase().includes(query));
      const matchesSeverity = severityFilter === "all" || alert.severity?.toLowerCase() === severityFilter;
      const matchesStatus = statusFilter === "all" || alert.status?.toLowerCase() === statusFilter;
      return matchesSearch && matchesSeverity && matchesStatus;
    });
  }, [alerts, search, severityFilter, statusFilter]);

  const pageCount = Math.max(1, Math.ceil(filteredAlerts.length / PAGE_SIZE));
  const visibleAlerts = filteredAlerts.slice((page - 1) * PAGE_SIZE, page * PAGE_SIZE);

  useEffect(() => setPage(1), [search, severityFilter, statusFilter]);

  const handleRunDetections = async () => {
    setRunning(true);
    setError("");
    setNotice("");
    try {
      const result = await runDetections();
      setExecution(result);
      setNotice("Detection run completed successfully.");
      await loadAlerts();
    } catch (err) {
      setError(err.response?.data?.detail || err.message || "Detection execution failed.");
    } finally {
      setRunning(false);
    }
  };

  const openAlert = async (alert) => {
    setSelectedAlert(alert);
    setDetailLoading(true);
    try {
      const details = await getAlert(alert.id);
      setSelectedAlert(details);
    } catch {
      // The list response already contains the complete alert schema.
    } finally {
      setDetailLoading(false);
    }
  };

  return (
    <div className="dashboard-content detections-page">
      <section className="welcome-section detection-welcome">
        <div>
          <div className="eyebrow"><span className="status-dot" /> SECURITY OPERATIONS CENTER</div>
          <h1>Detection Engineering</h1>
          <p>Execute detection rules, review generated alerts and investigate suspicious activity.</p>
        </div>
        <button className="run-detections-button" onClick={handleRunDetections} disabled={running}>
          {running ? <LoaderCircle size={17} className="detection-spin" /> : <Play size={17} />}
          {running ? "Running rules..." : "Run detections"}
        </button>
      </section>

      {error && <div className="detection-message error"><AlertCircle size={17} />{error}</div>}
      {notice && <div className="detection-message success"><CheckCircle2 size={17} />{notice}</div>}

      {execution && (
        <section className="execution-result">
          <div className="execution-result-heading"><CheckCircle2 size={18} /><strong>Latest execution completed</strong></div>
          <div className="execution-result-stats">
            <span><strong>{execution.rules_executed ?? 0}</strong> rules executed</span>
            <span><strong>{execution.events_analyzed ?? 0}</strong> events analyzed</span>
            <span><strong>{execution.alerts_created ?? 0}</strong> new alerts created</span>
          </div>
        </section>
      )}

      <section className="detection-stats-grid">
        <StatCard icon={ShieldAlert} label="Total alerts" value={counts.total} tone="blue" />
        <StatCard icon={AlertTriangle} label="Critical alerts" value={counts.critical} tone="red" />
        <StatCard icon={AlertCircle} label="High severity" value={counts.high} tone="orange" />
        <StatCard icon={Clock3} label="Open alerts" value={counts.open} tone="purple" />
      </section>

      <section className="panel detection-alerts-panel">
        <div className="panel-heading detection-panel-heading">
          <div><h2>Generated alerts</h2><p>Latest 500 alerts · Select a row to investigate</p></div>
          <button className="detection-refresh-button" onClick={loadAlerts} disabled={loading}>
            <RefreshCw size={15} className={loading ? "detection-spin" : ""} /> Refresh
          </button>
        </div>

        <div className="detection-toolbar">
          <label className="detection-search"><Search size={16} /><input value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search alerts, rules, users, IPs..." /></label>
          <label className="detection-filter"><Filter size={15} /><select value={severityFilter} onChange={(event) => setSeverityFilter(event.target.value)}><option value="all">All severities</option><option value="critical">Critical</option><option value="high">High</option><option value="medium">Medium</option><option value="low">Low</option></select></label>
          <label className="detection-filter"><select value={statusFilter} onChange={(event) => setStatusFilter(event.target.value)}><option value="all">All statuses</option><option value="open">Open</option><option value="investigating">Investigating</option><option value="resolved">Resolved</option><option value="closed">Closed</option></select></label>
        </div>

        <div className="detection-table-wrap">
          <table className="detection-table">
            <thead><tr><th>Alert</th><th>Rule</th><th>Severity</th><th>MITRE technique</th><th>Source</th><th>Status</th><th>Created</th></tr></thead>
            <tbody>
              {loading ? <tr><td colSpan="7" className="detection-table-state">Loading alerts...</td></tr> : visibleAlerts.length ? visibleAlerts.map((alert) => (
                <tr key={alert.id} onClick={() => openAlert(alert)} tabIndex={0} onKeyDown={(event) => event.key === "Enter" && openAlert(alert)}>
                  <td><strong className="detection-alert-title">{alert.title}</strong><small>#{alert.id} · {alert.rule_id}</small></td>
                  <td>{alert.rule_name || "Unknown rule"}</td>
                  <td><span className={`severity-pill ${String(alert.severity).toLowerCase()}`}>{label(alert.severity)}</span></td>
                  <td><span className="mitre-technique">{alert.mitre_technique || "Not mapped"}</span></td>
                  <td><span>{alert.source_ip || "Unknown IP"}</span><small>{alert.username || "Unknown user"}</small></td>
                  <td><span className={`status-pill ${String(alert.status).toLowerCase()}`}>{label(alert.status)}</span></td>
                  <td className="detection-date">{formatDate(alert.created_at)}</td>
                </tr>
              )) : <tr><td colSpan="7" className="detection-table-state">{error ? "Alerts could not be loaded." : "No alerts match the current filters."}</td></tr>}
            </tbody>
          </table>
        </div>

        <div className="detection-table-footer">
          <span>Showing {filteredAlerts.length ? (page - 1) * PAGE_SIZE + 1 : 0}–{Math.min(page * PAGE_SIZE, filteredAlerts.length)} of {filteredAlerts.length} alerts</span>
          <div><button onClick={() => setPage((current) => Math.max(1, current - 1))} disabled={page <= 1}>Previous</button><span>Page {page} of {pageCount}</span><button onClick={() => setPage((current) => Math.min(pageCount, current + 1))} disabled={page >= pageCount}>Next</button></div>
        </div>
      </section>

      <div className="detection-page-footnote"><Crosshair size={14} /> Detection execution evaluates stored security events against configured YAML rules. Existing alert fingerprints prevent duplicate alerts.</div>
      {detailLoading && selectedAlert && <div className="detection-detail-loading">Refreshing alert details...</div>}
      <AlertDetails alert={selectedAlert} onClose={() => setSelectedAlert(null)} />
    </div>
  );
}
