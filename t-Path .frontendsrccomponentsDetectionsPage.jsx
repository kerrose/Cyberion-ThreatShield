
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
import "./App.css";

const navigation = [
  { label: "Overview", icon: LayoutDashboard, active: true },
  { label: "Events", icon: Database },
  { label: "Detections", icon: ShieldAlert },
  { label: "Threat Hunting", icon: Crosshair },
  { label: "Incidents", icon: Siren },
  { label: "Playbooks", icon: BookOpen },