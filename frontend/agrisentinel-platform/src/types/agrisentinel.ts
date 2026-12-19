export type AppMode = 'live' | 'demo';

export type SupportedLanguage = 'en' | 'ta' | 'te' | 'hi';

export interface BackendHealth {
  status: string;
  system: string;
  version: string;
  timestamp: number;
  cryptographic_algorithm: string;
  weather_corroborator: string;
  tamper_attempts_blocked: number;
  monitored_farm_profiles: number;
}

export interface GridPlot {
  plot_id: string;
  node_id: string;
  farmer_name: string;
  phone: string;
  crop: string;
  state: string;
  district: string;
  region: string;
  language_code: string;
  language_name: string;
  sum_insured_inr: number;
  moisture_drought_threshold: number;
  temp_heatwave_threshold: number;
  rainfall_flood_threshold_mm: number;
  active: boolean;
  soil_moisture: number;
  temperature: number;
  humidity: number;
  pressure: number;
  rainfall_mm: number;
  status: string;
  crypto_status: string;
  weather_status: string;
}

export interface NodeRuntimeState {
  plot_id: string;
  node_id: string;
  farmer_name: string;
  crop: string;
  lifecycle_state: string;
  is_connected: boolean;
  battery_level: number;
  is_solar_charging: boolean;
  signal_strength_dbm: number;
  sequence_number: number;
  queued_packets_count: number;
  dropped_packets_count: number;
  active_fault: string;
  soil_moisture: number;
  temperature: number;
  rainfall_mm: number;
}

export interface RegisteredDevice {
  device_id: string;
  plot_id: string;
  public_key_hex: string;
  status: string;
  hardware_model: string;
  sensor_suite: string[];
}

export interface ClaimRecord {
  claim_id: string;
  evidence_id: string;
  plot_id: string;
  farmer_name: string;
  phone: string;
  crop: string;
  trigger_reason: string;
  claim_type: string;
  payout_calculated_inr: number;
  assessment_status: string;
  settlement_status: string;
  settlement_notice: string;
  timestamp: number;
}

export interface AuditLogEntry {
  id: number;
  timestamp: number;
  event_type: string;
  plot_id: string | null;
  node_id: string | null;
  payload_digest: string | null;
  result: string;
  details_json: string;
  prev_hash: string;
  current_hash: string;
}

export interface TelemetryArchiveRow {
  id: number;
  node_id: string;
  plot_id: string;
  sequence: number;
  timestamp: number;
  temperature: number;
  humidity: number;
  pressure: number;
  soil_moisture: number;
  rainfall_mm: number;
  battery_level: number;
  signature_hex: string;
  digest_hex: string;
  is_delayed: number;
  reception_timestamp: number;
}

export interface EvidencePackage {
  evidence_id: string;
  plot_id: string;
  node_id: string;
  timestamp: number;
  telemetry_json: string;
  device_trust_score: number;
  device_health_status: string;
  reconciliation_outcome:
    | 'CONSISTENT'
    | 'LOCALISED_EVENT_POSSIBLE'
    | 'CONFLICTING_EVIDENCE'
    | 'INSUFFICIENT_DATA'
    | 'DEVICE_RELIABILITY_CONCERN';
  explanation: string;
  external_weather_json?: string;
  external_weather?: {
    source_name: string;
    data_type: string;
    is_live: boolean;
    region: string;
    temperature_c: number;
    humidity_pct: number;
    pressure_hpa: number;
    cloud_cover_pct: number;
    rain_1h_mm: number;
    rain_3h_mm: number;
    timestamp: number;
  };
  created_at: number;
}

export interface FarmPassport {
  farm_profile: {
    plot_id: string;
    assigned_node_id: string;
    farmer_name: string;
    crop: string;
    state: string;
    district: string;
    region: string;
    lat: number;
    lon: number;
    language_code: string;
    language_name: string;
    sum_insured_inr: number;
    moisture_drought_threshold: number;
    temp_heatwave_threshold: number;
    rainfall_flood_threshold_mm: number;
  };
  device_registration: {
    node_id: string;
    hardware_model: string;
    cryptographic_algorithm: string;
    public_key: string;
    sensor_suite: string[];
    deployment_status: string;
  };
  audit_integrity: {
    is_valid: boolean;
    verified_records: number;
    hash_algorithm: string;
  };
  latest_evidence_package: EvidencePackage | null;
  recent_telemetry: TelemetryArchiveRow[];
  claims_history: ClaimRecord[];
  audit_events: AuditLogEntry[];
}

export interface BasisRiskComparison {
  traditional_pmfby_station: {
    name: string;
    distance_from_farm_km: number;
    recorded_temperature_c: number;
    recorded_rainfall_1h_mm: number;
    station_status: string;
    claim_decision: string;
    basis_risk_explanation: string;
  };
  agrisentinel_hyperlocal_node: {
    name: string;
    on_farm_soil_moisture_pct: number;
    on_farm_temperature_c: number;
    contractual_drought_threshold: number;
    crypto_verification: string;
    weather_corroboration: string;
    simulated_claim_status: string;
    settlement_integration: string;
    voice_dispatch: string;
  };
}

export interface AgronomicAdvisory {
  status?: string;
  source?: string;
  crop?: string;
  alert_level?: string;
  summary?: string;
  recommended_actions?: string[];
  spray_caution?: string;
  regional_message?: string;
  language_name?: string;
  disclaimer?: string;
}

export interface ValidationMetrics {
  system_status: string;
  demonstrated_maturity_rating: string;
  metrics: {
    name: string;
    formula: string;
    measured_value: string;
    sample_size: number;
    status: string;
  }[];
}

export interface LiveFieldReading {
  soil_moisture: number | null;
  temperature: number | null;
  humidity: number | null;
  pressure: number | null;
  rainfall_mm: number | null;
  rain_detected?: boolean | null;
  rain_tips?: number | null;
  soil_adc?: number | null;
}

export interface LiveFieldHistoryPoint {
  timestamp: number;
  soil_moisture: number | null;
  temperature: number | null;
  humidity: number | null;
  pressure: number | null;
  rainfall_mm: number | null;
}

export interface LiveFieldWeatherContext {
  source_name: string;
  data_type: string;
  is_live: boolean;
  lat: number;
  lon: number;
  region: string;
  temperature_c: number;
  humidity_pct: number;
  pressure_hpa: number;
  cloud_cover_pct: number;
  rain_1h_mm: number;
  rain_3h_mm: number;
  timestamp: number;
}

export interface LiveFieldStatus {
  plot_id: string;
  field_label: string;
  node_id: string;
  farmer_name: string;
  crop: string;
  district: string;
  state: string;
  region: string;
  language_code: string;
  language_name: string;
  has_live_packet: boolean;
  is_fresh: boolean;
  is_simulated?: boolean;
  scenario_label?: string;
  scenario_tone?: 'ok' | 'warn' | 'alert';
  connection_status: 'LIVE' | 'STALE' | 'WAITING_FOR_DEVICE' | 'SIMULATED';
  ingest_source: 'hardware_signed' | 'edge_ingest' | 'simulated' | 'none';
  crypto_verified: boolean;
  bme_present: boolean | null;
  rain_present?: boolean | null;
  last_received_at: number | null;
  age_seconds: number | null;
  reading: LiveFieldReading | null;
  thresholds: {
    drought_moisture_pct: number;
    heatwave_temp_c: number;
    flood_rain_mm: number;
  };
  weather_context: LiveFieldWeatherContext | null;
  history: LiveFieldHistoryPoint[];
}

export interface VoiceContact {
  plot_id: string;
  farmer_name: string;
  phone_number: string;
  language_code: string;
  auto_call_on_disaster: boolean;
  updated_at?: number;
}

export interface VoiceCallLogItem {
  timestamp: number;
  plot_id: string;
  phone_number: string;
  language_code: string;
  disaster_type: string;
  mode?: string;
  status?: string;
}

export interface VoiceContactsResponse {
  contacts: Record<string, VoiceContact>;
  twilio_configured: boolean;
  history: VoiceCallLogItem[];
}

export interface VoiceCallResult {
  status: string;
  mode: string;
  message?: string;
  missing_fields?: string | null;
  call_sid?: string;
  to_phone?: string;
  language_code?: string;
  twiml_preview?: string;
  sanitized_message?: string;
}

export interface LiveFieldsResponse {
  fields: LiveFieldStatus[];
  any_live_connected: boolean;
  freshness_window_seconds: number;
  server_time: number;
}

export interface DiscoveredDevice {
  plot_id: string;
  field_label: string;
  node_id: string;
  hardware_family: string;
  status:
    | 'DETECTED_RECEIVING_DATA'
    | 'CONNECTED_PARTIAL_SENSORS'
    | 'DISCOVERED_NO_RECENT_TELEMETRY'
    | 'PACKET_REJECTED'
    | 'NO_DEVICE_DETECTED';
  summary: string;
  ingest_source: 'hardware_signed' | 'edge_ingest' | 'none';
  crypto_verified: boolean;
  client_ip: string | null;
  last_received_at: number | null;
  age_seconds: number | null;
  available_sensors: string[];
  unavailable_sensors: string[];
  last_rejection: {
    plot_id: string;
    node_id: string;
    failure_stage: string;
    message: string;
    client_ip: string | null;
    timestamp: number;
  } | null;
}

export interface DeviceDiscoveryResult {
  checked_at: number;
  overall_status:
    | 'DEVICE_RECEIVING_DATA'
    | 'DEVICE_STALE'
    | 'DISCOVERED_NO_TELEMETRY'
    | 'INVALID_PACKET_REJECTED'
    | 'NO_DEVICE_FOUND';
  headline: string;
  udp_discovery: {
    listener_active: boolean;
    port: number;
    bind_error: string | null;
    recent_probes: { ip: string; age_seconds: number; timestamp: number }[];
  };
  backend_lan_ips: string[];
  serial_ports_detected: { port: string; driver: string }[];
  devices: DiscoveredDevice[];
  guidance: string[];
}
