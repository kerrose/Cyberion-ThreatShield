
import { useCallback, useEffect, useState } from "react";
import {
  Activity,
  AlertTriangle,
  Bell,
  BookOpen,
  CheckCircle2,
  Clock3,
  Crosshair,
  Database,
  FileSearch,
  LayoutDashboard,
  RefreshCw,
  Shield,
  ShieldAlert,
  Siren,
  Target,
  TrendingUp,
  Wifi,
} from "lucide-react";

import {
  Area,
  AreaChart,
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";

import { getOverview, getTrends } from "./services/api";
import EventsPage from "./components/EventsPage";
import DetectionsPage from "./components/DetectionsPage";
import ThreatHuntingPage from "./components/ThreatHuntingPage";
import IncidentsPage from "./components/IncidentsPage";
import "./App.css";

const navigation = [
  { label: "Overview", icon: LayoutDashboard },
  { label: "Events", icon: Database },
  { label: "Detections", icon: ShieldAlert },
  { label: "Threat Hunting", icon: Crosshair },
  { label: "Incidents", icon: Siren },
  { label: "Playbooks", icon: BookOpen },
  { label: "MITRE Coverage", icon: Target },
];

const severityColors = {
  critical: "#ef4444",
  high: "#f97316",
  medium: "#eab308",
  low: "#22c55e",
  informational: "#38bdf8",
  info: "#38bdf8",
  unknown: "#64748b",
};

function formatLabel(value) {
  return String(value)
    .replaceAll("_", " ")
    .replace(/\b\w/g, (letter) => letter.toUpperCase());
}

function MetricCard({ title, value, icon: Icon, description, accent }) {
  return (
    <div className="metric-card">
      <div className="metric-top">
        <span>{title}</span>
        <div className={`metric-icon ${accent}`}>
          <Icon size={19} />
        </div>
      </div>
      <div className="metric-value">{value ?? 0}</div>
      <div className="metric-description">{description}</div>
    </div>
  );
}

function Panel({ title, subtitle, children, className = "" }) {
  return (
    <section className={`panel ${className}`}>
      <div className="panel-heading">
        <div>
          <h2>{title}</h2>
          {subtitle && <p>{subtitle}</p>}
        </div>
      </div>
      {children}
    </section>
  );
}

function EmptyState({ message }) {
  return <div className="empty-state">{message}</div>;
}

function ChartTooltip({ active, payload, label }) {
  if (!active || !payload?.length) return null;

  return (
    <div className="chart-tooltip">
      <strong>{label}</strong>
      {payload.map((item) => (
        <div key={item.dataKey} className="tooltip-row">
          <span style={{ background: item.color }} />
          {item.name}: <b>{item.value}</b>
        </div>
      ))}
    </div>
  );
}

function App() {
  const [activePage, setActivePage] = useState("Overview");
  const [overview, setOverview] = useState(null);
  const [trends, setTrends] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [lastUpdated, setLastUpdated] = useState(null);

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setError("");

    try {
      const [overviewData, trendData] = await Promise.all([
        getOverview(),
        getTrends(7),
      ]);

      setOverview(overviewData);
      setTrends(trendData.data || []);
      setLastUpdated(new Date());
    } catch (err) {
      setError(
        err.response?.data?.detail ||
          err.message ||
          "Unable to load dashboard data.",
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  const totals = overview?.totals || {};
  const alertSeverity = overview?.alert_severity || {};
  const incidentStatus = overview?.incident_status || {};
  const topRules = overview?.top_detection_rules || [];
  const recentActivity = overview?.recent_activity || [];

  const severityData = Object.entries(alertSeverity).map(([name, value]) => ({
    name: formatLabel(name),
    value,
    color: severityColors[name.toLowerCase()] || severityColors.unknown,
  }));

  const incidentData = Object.entries(incidentStatus).map(([name, value]) => ({
    name: formatLabel(name),
    count: value,
  }));

  const criticalAlerts = alertSeverity.critical || 0;
  const highAlerts = alertSeverity.high || 0;

  return (
    <div className="app-shell">
      <aside className="sidebar">
        <div className="brand">
          <div className="brand-mark">
            <Shield size={25} />
          </div>
          <div>
            <h1>CYBERION</h1>
            <span>THREATSHIELD</span>
          </div>
        </div>

        <div className="sidebar-label">SECURITY OPERATIONS</div>

        <nav className="navigation">
          {navigation.map(({ label, icon: Icon }) => (
            <button
              key={label}
              type="button"
              className={`nav-item ${activePage === label ? "active" : ""}`}
              onClick={() => setActivePage(label)}
              aria-current={activePage === label ? "page" : undefined}
              style={{
                width: "100%",
                border: "none",
                background: "transparent",
                textAlign: "left",
                fontFamily: "inherit",
              }}
            >
              <Icon size={18} />
              <span>{label}</span>
              {activePage === label && <span className="active-indicator" />}
            </button>
          ))}
        </nav>

        <div className="sidebar-bottom">
          <div className="system-status">
            <span className="status-dot" />
            <div>
              <strong>System operational</strong>
              <small>ThreatShield API</small>
            </div>
          </div>
          <div className="sidebar-version">CYBERION v0.7.0</div>
        </div>
      </aside>

      <main className="main-content">
        <header className="topbar">
          <div className="breadcrumb">
            <span>Security Operations</span>
            <span className="breadcrumb-divider">/</span>
            <strong>{activePage}</strong>
          </div>

          <div className="topbar-actions">
            <div className="connection-status">
              <Wifi size={15} />
              API CONNECTION
            </div>

            {activePage === "Overview" && (
              <button
                className="refresh-button"
                onClick={loadDashboard}
                disabled={loading}
                type="button"
              >
                <RefreshCw size={15} className={loading ? "spin" : ""} />
                Refresh
              </button>
            )}

            <div className="notification-icon">
              <Bell size={19} />
            </div>
          </div>
        </header>

        {activePage === "Overview" && (
          <div className="dashboard-content">
            <section className="welcome-section">
              <div>
                <div className="eyebrow">
                  <span className="status-dot" />
                  SECURITY OPERATIONS CENTER
                </div>
                <h1>Security Overview</h1>
                <p>
                  Monitor threats, investigate alerts and track your security
                  posture.
                </p>
              </div>

              <div className="last-updated">
                <Clock3 size={15} />
                {lastUpdated
                  ? `Updated ${lastUpdated.toLocaleTimeString()}`
                  : "Waiting for data"}
              </div>
            </section>

            {error && (
              <div className="error-banner">
                <AlertTriangle size={18} />
                <div>
                  <strong>Dashboard data unavailable</strong>
                  <p>{error}</p>
                  <small>
                    Check that FastAPI is running on port 8000.
                  </small>
                </div>
                <button onClick={loadDashboard} type="button">
                  Retry
                </button>
              </div>
            )}

            <section className="metrics-grid">
              <MetricCard
                title="Security Events"
                value={loading ? "..." : totals.events}
                icon={Activity}
                description="Total ingested events"
                accent="cyan"
              />
              <MetricCard
                title="Security Alerts"
                value={loading ? "..." : totals.alerts}
                icon={ShieldAlert}
                description={`${criticalAlerts} critical · ${highAlerts} high severity`}
                accent="orange"
              />
              <MetricCard
                title="Incidents"
                value={loading ? "..." : totals.incidents}
                icon={Siren}
                description={`${incidentStatus.open || 0} currently open`}
                accent="red"
              />
              <MetricCard
                title="Threat Hunts"
                value={loading ? "..." : totals.hunts}
                icon={Crosshair}
                description="Total investigations"
                accent="purple"
              />
              <MetricCard
                title="Playbook Executions"
                value={loading ? "..." : totals.playbook_executions}
                icon={CheckCircle2}
                description="Response workflows launched"
                accent="green"
              />
            </section>

            <section className="charts-grid">
              <Panel
                title="Security Activity Trends"
                subtitle="Events and alerts over the last 7 days"
                className="trend-panel"
              >
                {trends.length ? (
                  <ResponsiveContainer width="100%" height={270}>
                    <AreaChart data={trends}>
                      <defs>
                        <linearGradient
                          id="eventGradient"
                          x1="0"
                          y1="0"
                          x2="0"
                          y2="1"
                        >
                          <stop
                            offset="0%"
                            stopColor="#06b6d4"
                            stopOpacity={0.3}
                          />
                          <stop
                            offset="95%"
                            stopColor="#06b6d4"
                            stopOpacity={0}
                          />
                        </linearGradient>
                        <linearGradient
                          id="alertGradient"
                          x1="0"
                          y1="0"
                          x2="0"
                          y2="1"
                        >
                          <stop
                            offset="0%"
                            stopColor="#f97316"
                            stopOpacity={0.25}
                          />
                          <stop
                            offset="95%"
                            stopColor="#f97316"
                            stopOpacity={0}
                          />
                        </linearGradient>
                      </defs>

                      <CartesianGrid
                        stroke="#263244"
                        strokeDasharray="3 3"
                        vertical={false}
                      />
                      <XAxis
                        dataKey="date"
                        tickFormatter={(value) =>
                          new Date(`${value}T00:00:00`).toLocaleDateString(
                            undefined,
                            { day: "2-digit", month: "short" },
                          )
                        }
                        stroke="#64748b"
                        tick={{ fill: "#94a3b8", fontSize: 11 }}
                      />
                      <YAxis
                        allowDecimals={false}
                        stroke="#64748b"
                        tick={{ fill: "#94a3b8", fontSize: 11 }}
                      />
                      <Tooltip content={<ChartTooltip />} />
                      <Area
                        type="monotone"
                        dataKey="events"
                        name="Events"
                        stroke="#06b6d4"
                        strokeWidth={2}
                        fill="url(#eventGradient)"
                      />
                      <Area
                        type="monotone"
                        dataKey="alerts"
                        name="Alerts"
                        stroke="#f97316"
                        strokeWidth={2}
                        fill="url(#alertGradient)"
                      />
                    </AreaChart>
                  </ResponsiveContainer>
                ) : (
                  <EmptyState message="No trend data available for this period." />
                )}
              </Panel>

              <Panel
                title="Alert Severity"
                subtitle="Distribution of detected alerts"
                className="severity-panel"
              >
                {severityData.length ? (
                  <>
                    <div className="severity-chart">
                      <ResponsiveContainer width="100%" height={205}>
                        <PieChart>
                          <Pie
                            data={severityData}
                            dataKey="value"
                            nameKey="name"
                            innerRadius={62}
                            outerRadius={86}
                            paddingAngle={4}
                            stroke="none"
                          >
                            {severityData.map((entry) => (
                              <Cell key={entry.name} fill={entry.color} />
                            ))}
                          </Pie>
                          <Tooltip />
                        </PieChart>
                      </ResponsiveContainer>

                      <div className="donut-center">
                        <strong>{totals.alerts || 0}</strong>
                        <span>Total alerts</span>
                      </div>
                    </div>

                    <div className="severity-legend">
                      {severityData.map((item) => (
                        <div key={item.name}>
                          <span>
                            <i style={{ background: item.color }} />
                            {item.name}
                          </span>
                          <strong>{item.value}</strong>
                        </div>
                      ))}
                    </div>
                  </>
                ) : (
                  <EmptyState message="No alert severity data available." />
                )}
              </Panel>
            </section>

            <section className="lower-grid">
              <Panel
                title="Incident Status"
                subtitle="Current incident distribution"
              >
                {incidentData.length ? (
                  <ResponsiveContainer width="100%" height={235}>
                    <BarChart data={incidentData} layout="vertical">
                      <CartesianGrid
                        stroke="#263244"
                        strokeDasharray="3 3"
                        horizontal={false}
                      />
                      <XAxis
                        type="number"
                        allowDecimals={false}
                        stroke="#64748b"
                        tick={{ fill: "#94a3b8", fontSize: 11 }}
                      />
                      <YAxis
                        type="category"
                        dataKey="name"
                        width={105}
                        stroke="#64748b"
                        tick={{ fill: "#cbd5e1", fontSize: 11 }}
                      />
                      <Tooltip content={<ChartTooltip />} />
                      <Bar
                        dataKey="count"
                        name="Incidents"
                        fill="#818cf8"
                        radius={[0, 5, 5, 0]}
                        barSize={20}
                      />
                    </BarChart>
                  </ResponsiveContainer>
                ) : (
                  <EmptyState message="No incident records available." />
                )}
              </Panel>

              <Panel
                title="Top Detection Rules"
                subtitle="Rules generating the most alerts"
              >
                {topRules.length ? (
                  <div className="rules-list">
                    {topRules.map((rule, index) => (
                      <div className="rule-row" key={rule.rule_id}>
                        <div className="rule-rank">
                          {String(index + 1).padStart(2, "0")}
                        </div>
                        <div className="rule-info">
                          <strong>{rule.rule_name}</strong>
                          <small>{rule.rule_id}</small>
                        </div>
                        <div className="rule-count">
                          {rule.alert_count}
                          <small>alerts</small>
                        </div>
                      </div>
                    ))}
                  </div>
                ) : (
                  <EmptyState message="No detection rule activity yet." />
                )}
              </Panel>
            </section>

            <Panel
              title="Recent Security Activity"
              subtitle="Latest events, alerts, incidents and response actions"
              className="activity-panel"
            >
              {recentActivity.length ? (
                <div className="activity-list">
                  {recentActivity.slice(0, 8).map((item, index) => (
                    <div
                      className="activity-row"
                      key={`${item.category}-${item.id}-${index}`}
                    >
                      <div className={`activity-icon ${item.category}`}>
                        {item.category === "alert" ? (
                          <AlertTriangle size={17} />
                        ) : item.category === "incident" ? (
                          <Siren size={17} />
                        ) : item.category === "playbook" ? (
                          <BookOpen size={17} />
                        ) : item.category === "incident_activity" ? (
                          <FileSearch size={17} />
                        ) : (
                          <Activity size={17} />
                        )}
                      </div>

                      <div className="activity-details">
                        <strong>
                          {item.title || formatLabel(item.category)}
                        </strong>
                        <span>
                          {item.description || "No additional details"}
                        </span>
                      </div>

                      <div className="activity-meta">
                        <span className={`category-tag ${item.category}`}>
                          {formatLabel(item.category)}
                        </span>
                        <time>
                          {item.timestamp
                            ? new Date(item.timestamp).toLocaleString()
                            : "Unknown time"}
                        </time>
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <EmptyState message="No recent activity recorded." />
              )}
            </Panel>

            <footer className="dashboard-footer">
              <span>CYBERION THREATSHIELD</span>
              <span>Detection Engineering & Threat Hunting Platform</span>
              <span>v0.7.0</span>
            </footer>
          </div>
        )}

        {activePage === "Events" && <EventsPage />}

        {activePage === "Detections" && <DetectionsPage />}

        {activePage === "Threat Hunting" && <ThreatHuntingPage />}

        {activePage === "Incidents" && <IncidentsPage />}

        {!["Overview", "Events", "Detections", "Threat Hunting", "Incidents"].includes(activePage) && (
          <div className="dashboard-content">
            <section className="welcome-section">
              <div>
                <div className="eyebrow">
                  <span className="status-dot" />
                  SECURITY OPERATIONS CENTER
                </div>
                <h1>{activePage}</h1>
                <p>
                  This module is queued for frontend integration. Its backend
                  functionality will be connected in the next implementation
                  stage.
                </p>
              </div>
            </section>
          </div>
        )}
      </main>
    </div>
  );
}

export default App;

