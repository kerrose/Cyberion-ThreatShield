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