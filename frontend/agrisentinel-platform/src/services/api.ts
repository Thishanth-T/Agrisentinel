import {
  AgronomicAdvisory,
  AuditLogEntry,
  BackendHealth,
  BasisRiskComparison,
  ClaimRecord,
  DeviceDiscoveryResult,
  FarmPassport,
  GridPlot,
  LiveFieldsResponse,
  NodeRuntimeState,
  RegisteredDevice,
  ValidationMetrics,
  VoiceCallResult,
  VoiceContact,
  VoiceContactsResponse,
} from '../types/agrisentinel';

const BASE_URL = (import.meta.env.VITE_API_BASE_URL as string | undefined)?.replace(/\/$/, '') ?? '';

async function fetchJson<T>(path: string, init?: RequestInit, timeoutMs = 4500): Promise<T> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);
  try {
    const res = await fetch(`${BASE_URL}${path}`, {
      ...init,
      headers: {
        'Content-Type': 'application/json',
        ...(init?.headers ?? {}),
      },
      signal: controller.signal,
    });
    if (!res.ok) {
      let detail: unknown = `${res.status} ${res.statusText}`;
      try {
        const errBody = await res.json();
        detail = errBody.detail ?? errBody;
      } catch {
        // leave text detail
      }
      const err = new Error(typeof detail === 'string' ? detail : JSON.stringify(detail)) as Error & {
        status?: number;
        detail?: unknown;
      };
      err.status = res.status;
      err.detail = detail;
      throw err;
    }
    return (await res.json()) as T;
  } finally {
    window.clearTimeout(timer);
  }
}

export const api = {
  baseUrl: BASE_URL,

  getHealth: () => fetchJson<BackendHealth>('/health', undefined, 2500),

  getGrid: () => fetchJson<{ grid: GridPlot[]; tamper_attempts_blocked: number }>('/api/grid'),

  getLiveFields: () => fetchJson<LiveFieldsResponse>('/api/live/fields', undefined, 3000),

  discoverDevices: () =>
    fetchJson<DeviceDiscoveryResult>('/api/devices/discover', { method: 'POST' }, 5000),

  getNodesState: () => fetchJson<{ nodes: NodeRuntimeState[] }>('/api/nodes/state'),

  getRegistry: () =>
    fetchJson<{ registered_devices: RegisteredDevice[]; total_count: number }>('/api/registry'),

  getPassport: (plotId: string) => fetchJson<FarmPassport>(`/api/passport/${encodeURIComponent(plotId)}`),

  getBasisRiskComparison: () => fetchJson<BasisRiskComparison>('/api/basis-risk-comparison'),

  getClaims: () =>
    fetchJson<{
      claims: ClaimRecord[];
      total_claims_count: number;
      total_benefit_calculated_inr: number;
      notice: string;
    }>('/api/claims'),

  getAuditLog: () =>
    fetchJson<{ audit_log: AuditLogEntry[]; tamper_attempts_blocked: number }>('/api/audit'),

  getAdvisory: (plotId: string) =>
    fetchJson<AgronomicAdvisory>(`/api/advisory/${encodeURIComponent(plotId)}`),

  getValidationMetrics: () => fetchJson<ValidationMetrics>('/api/validation/metrics'),

  seedDemo: () => fetchJson<{ status: string }>('/api/demo/seed', { method: 'POST' }),

  triggerScenario: (scenario: string, plotId: string, intensity = 1.0) =>
    fetchJson<{ status: string; evaluation?: Record<string, unknown>; queued_count?: number }>(
      '/api/simulation/scenario',
      {
        method: 'POST',
        body: JSON.stringify({ scenario, plot_id: plotId, intensity }),
      }
    ),

  setConnectivity: (plotId: string, online: boolean) =>
    fetchJson<{
      plot_id: string;
      is_connected: boolean;
      lifecycle_state: string;
      recovered_packets_count: number;
    }>('/api/simulation/connectivity', {
      method: 'POST',
      body: JSON.stringify({ plot_id: plotId, online }),
    }),

  submitTelemetryRaw: (body: Record<string, unknown>, isSelfTest = false) =>
    fetchJson<Record<string, unknown>>('/api/telemetry', {
      method: 'POST',
      headers: isSelfTest ? { 'X-AgriSentinel-SelfTest': '1' } : undefined,
      body: JSON.stringify(body),
    }),

  getTtsUrl: (text: string, lang: string) =>
    `${BASE_URL}/api/voice/tts?text=${encodeURIComponent(text)}&lang=${encodeURIComponent(lang)}`,

  getVoiceContacts: () => fetchJson<VoiceContactsResponse>('/api/voice/contacts', undefined, 3000),

  saveVoiceContact: (contact: Omit<VoiceContact, 'updated_at'>) =>
    fetchJson<{ status: string; contact: VoiceContact }>('/api/voice/contacts', {
      method: 'POST',
      body: JSON.stringify(contact),
    }),

  triggerVoiceCall: (payload: {
    plot_id: string;
    phone_number: string;
    language_code: string;
    disaster_type: string;
  }) =>
    fetchJson<VoiceCallResult>('/api/telecom/trigger-voice', {
      method: 'POST',
      body: JSON.stringify(payload),
    }, 12000),
};
