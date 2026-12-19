import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { api } from '../services/api';
import { SIMULATED_FIELDS } from '../data/simulatedFields';
import {
  AppMode,
  AuditLogEntry,
  BackendHealth,
  ClaimRecord,
  DeviceDiscoveryResult,
  FarmPassport,
  LiveFieldStatus,
} from '../types/agrisentinel';

export interface AgriDataState {
  mode: AppMode;
  setMode: (mode: AppMode) => void;
  backendReachable: boolean;
  anyLiveConnected: boolean;
  loading: boolean;
  discovering: boolean;
  discoveryResult: DeviceDiscoveryResult | null;
  discoveryError: string | null;
  lastCheckedAt: number | null;
  error: string | null;
  health: BackendHealth | null;
  liveFields: LiveFieldStatus[];
  selectedPlotId: string;
  setSelectedPlotId: (plotId: string) => void;
  claims: ClaimRecord[];
  auditLog: AuditLogEntry[];
  passport: FarmPassport | null;
  tamperBlockedCount: number;
  refresh: () => Promise<void>;
  runDeviceDiscovery: () => Promise<DeviceDiscoveryResult | null>;
}

/**
 * Fallback field shells used ONLY to identify the two physical fields
 * when the backend is unreachable. Reading is strictly `null` so no fake
 * sensor value is ever displayed as live hardware data.
 */
const OFFLINE_REAL_FIELD_SHELLS: LiveFieldStatus[] = [
  {
    plot_id: 'plot_1',
    field_label: 'Field 01',
    node_id: 'node_1',
    farmer_name: 'Murugan K.',
    crop: 'Paddy',
    district: 'Madurai',
    state: 'Tamil Nadu',
    region: 'Vaigai Basin',
    language_code: 'ta-IN',
    language_name: 'Tamil',
    has_live_packet: false,
    is_fresh: false,
    is_simulated: false,
    connection_status: 'WAITING_FOR_DEVICE',
    ingest_source: 'none',
    crypto_verified: false,
    bme_present: null,
    rain_present: true,
    last_received_at: null,
    age_seconds: null,
    reading: null,
    thresholds: {
      drought_moisture_pct: 18,
      heatwave_temp_c: 41.5,
      flood_rain_mm: 70,
    },
    weather_context: null,
    history: [],
  },
  {
    plot_id: 'plot_2',
    field_label: 'Field 02',
    node_id: 'node_2',
    farmer_name: 'Ram Prasad',
    crop: 'Wheat',
    district: 'Varanasi',
    state: 'Uttar Pradesh',
    region: 'Gangetic Plain',
    language_code: 'hi-IN',
    language_name: 'Hindi',
    has_live_packet: false,
    is_fresh: false,
    is_simulated: false,
    connection_status: 'WAITING_FOR_DEVICE',
    ingest_source: 'none',
    crypto_verified: false,
    bme_present: false,
    rain_present: false, // ESP8266 has NO rain sensor fitted
    last_received_at: null,
    age_seconds: null,
    reading: null,
    thresholds: {
      drought_moisture_pct: 18,
      heatwave_temp_c: 40,
      flood_rain_mm: 75,
    },
    weather_context: null,
    history: [],
  },
];

export function useAgriData(): AgriDataState {
  const [mode, setMode] = useState<AppMode>('live');
  const [backendReachable, setBackendReachable] = useState(false);
  const [anyLiveConnected, setAnyLiveConnected] = useState(false);
  const [loading, setLoading] = useState(true);
  const [discovering, setDiscovering] = useState(false);
  const [discoveryResult, setDiscoveryResult] = useState<DeviceDiscoveryResult | null>(null);
  const [discoveryError, setDiscoveryError] = useState<string | null>(null);
  const [lastCheckedAt, setLastCheckedAt] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);

  const [health, setHealth] = useState<BackendHealth | null>(null);
  const [realFields, setRealFields] = useState<LiveFieldStatus[]>(OFFLINE_REAL_FIELD_SHELLS);
  const [selectedPlotId, setSelectedPlotId] = useState<string>('plot_1');
  const [claims, setClaims] = useState<ClaimRecord[]>([]);
  const [auditLog, setAuditLog] = useState<AuditLogEntry[]>([]);
  const [passport, setPassport] = useState<FarmPassport | null>(null);
  const [tamperBlockedCount, setTamperBlockedCount] = useState<number>(0);
  const pollInFlightRef = useRef(false);
  const selectedPlotRef = useRef(selectedPlotId);
  selectedPlotRef.current = selectedPlotId;

  // Merge the 2 genuine hardware fields (never faked) + 7 clearly labeled simulated fields
  const liveFields = useMemo<LiveFieldStatus[]>(() => {
    const normalizedReal = realFields.map((f) =>
      f.plot_id === 'plot_2'
        ? { ...f, is_simulated: false, rain_present: false }
        : { ...f, is_simulated: false, rain_present: true }
    );
    return [...normalizedReal, ...SIMULATED_FIELDS];
  }, [realFields]);

  const refresh = useCallback(async (silent = false) => {
    if (pollInFlightRef.current) return;
    pollInFlightRef.current = true;
    if (!silent) setLoading(true);
    try {
      const healthRes = await api.getHealth();
      setHealth(healthRes);
      setBackendReachable(true);
      setTamperBlockedCount(healthRes.tamper_attempts_blocked ?? 0);
      setError(null);

      const [fieldsRes, discoverRes, claimsRes, auditRes, passportRes] = await Promise.allSettled([
        api.getLiveFields(),
        api.discoverDevices(),
        api.getClaims(),
        api.getAuditLog(),
        api.getPassport(selectedPlotRef.current),
      ]);

      if (fieldsRes.status === 'fulfilled') {
        setRealFields(fieldsRes.value.fields);
        setAnyLiveConnected(fieldsRes.value.any_live_connected);
      } else {
        setRealFields(OFFLINE_REAL_FIELD_SHELLS);
        setAnyLiveConnected(false);
      }

      if (discoverRes.status === 'fulfilled') {
        setDiscoveryResult(discoverRes.value);
        setDiscoveryError(null);
      }

      if (claimsRes.status === 'fulfilled') {
        setClaims(claimsRes.value.claims);
      }
      if (auditRes.status === 'fulfilled') {
        setAuditLog(auditRes.value.audit_log);
        setTamperBlockedCount(
          auditRes.value.tamper_attempts_blocked ?? healthRes.tamper_attempts_blocked ?? 0
        );
      }
      if (passportRes.status === 'fulfilled') {
        setPassport(passportRes.value);
      }
      setLastCheckedAt(Date.now());
    } catch {
      setBackendReachable(false);
      setAnyLiveConnected(false);
      setHealth(null);
      setRealFields(OFFLINE_REAL_FIELD_SHELLS);
      setClaims([]);
      setAuditLog([]);
      setPassport(null);
      setError('AgriSentinel service is currently offline. Waiting to reconnect.');
      setLastCheckedAt(Date.now());
    } finally {
      pollInFlightRef.current = false;
      if (!silent) setLoading(false);
    }
  }, []);

  // Fast silent live sync (every 2 seconds) for readings & device discovery without UI flicker
  const syncLiveOnly = useCallback(async () => {
    if (pollInFlightRef.current || document.visibilityState !== 'visible') return;
    pollInFlightRef.current = true;
    try {
      const [fieldsRes, discoverRes] = await Promise.allSettled([
        api.getLiveFields(),
        api.discoverDevices(),
      ]);

      if (fieldsRes.status === 'fulfilled') {
        setBackendReachable(true);
        setError(null);
        setRealFields(fieldsRes.value.fields);
        setAnyLiveConnected(fieldsRes.value.any_live_connected);
        setLastCheckedAt(Date.now());
      } else {
        setBackendReachable(false);
        setAnyLiveConnected(false);
        setRealFields(OFFLINE_REAL_FIELD_SHELLS);
      }

      if (discoverRes.status === 'fulfilled') {
        setDiscoveryResult(discoverRes.value);
        setDiscoveryError(null);
      }
    } finally {
      pollInFlightRef.current = false;
    }
  }, []);

  const runDeviceDiscovery = useCallback(async (): Promise<DeviceDiscoveryResult | null> => {
    setDiscovering(true);
    setDiscoveryError(null);
    try {
      const result = await api.discoverDevices();
      setDiscoveryResult(result);
      setBackendReachable(true);
      await refresh(true);
      return result;
    } catch (err: unknown) {
      const e = err as { name?: string; status?: number };
      if (e.name === 'AbortError') {
        setDiscoveryError(
          'Discovery timed out after 5 seconds. Confirm the backend is responsive on port 8000.'
        );
      } else if (e.status === 404) {
        setDiscoveryError(
          'Backend is running an older version without /api/devices/discover. Restart agrisentinel-platform/backend/backend.py on port 8000.'
        );
      } else {
        setDiscoveryError(
          'Backend unavailable on port 8000. Start agrisentinel-platform/backend/backend.py so device discovery can run.'
        );
        setBackendReachable(false);
      }
      setDiscoveryResult(null);
      return null;
    } finally {
      setDiscovering(false);
    }
  }, [refresh]);

  useEffect(() => {
    void refresh(false);
    // Continuous 2s live telemetry + auto-discovery sync (no manual refresh required!)
    const liveTimer = window.setInterval(() => {
      void syncLiveOnly();
    }, 2000);
    // Background 12s sync for audit/claims/passport
    const fullTimer = window.setInterval(() => {
      if (document.visibilityState === 'visible') {
        void refresh(true);
      }
    }, 12000);
    return () => {
      window.clearInterval(liveTimer);
      window.clearInterval(fullTimer);
    };
  }, [refresh, syncLiveOnly]);

  // Refresh passport immediately when user switches selected field
  useEffect(() => {
    if (backendReachable) {
      void api.getPassport(selectedPlotId).then(setPassport).catch(() => {});
    }
  }, [selectedPlotId, backendReachable]);

  return {
    mode,
    setMode,
    backendReachable,
    anyLiveConnected,
    loading,
    discovering,
    discoveryResult,
    discoveryError,
    lastCheckedAt,
    error,
    health,
    liveFields,
    selectedPlotId,
    setSelectedPlotId,
    claims,
    auditLog,
    passport,
    tamperBlockedCount,
    refresh,
    runDeviceDiscovery,
  };
}
