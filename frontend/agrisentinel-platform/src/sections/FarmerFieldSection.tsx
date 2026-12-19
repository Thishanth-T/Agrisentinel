import React, { useMemo, useState } from 'react';
import {
  ResponsiveContainer,
  AreaChart,
  Area,
  XAxis,
  YAxis,
  Tooltip,
  CartesianGrid,
} from 'recharts';
import {
  Droplets,
  Thermometer,
  CloudRain,
  Wind,
  Gauge,
  RefreshCw,
  CloudOff,
  Radio,
  Radar,
  CheckCircle2,
  XCircle,
  AlertTriangle,
  Usb,
  FlaskConical,
} from 'lucide-react';
import { AgriDataState } from '../hooks/useAgriData';
import { useSlideInView } from '../hooks/useSlideInView';
import { smoothScrollToId } from '../utils/smoothScroll';

interface FarmerFieldSectionProps {
  data: AgriDataState;
}

function formatUpdatedTime(epochSec: number | null): string {
  if (!epochSec) return 'None yet';
  return new Date(epochSec * 1000).toLocaleTimeString([], {
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
  });
}

function formatAge(seconds: number | null): string {
  if (seconds === null) return '';
  if (seconds < 60) return `${Math.round(seconds)}s ago`;
  const mins = Math.floor(seconds / 60);
  if (mins < 60) return `${mins}m ago`;
  return `${Math.floor(mins / 60)}h ago`;
}

/**
 * SLIDE 05 — 9-FIELD MONITORING VIEW
 * - Field 01 (ESP32) & Field 02 (ESP8266, NO rain sensor & NO BME280 unless wired):
 *   STRICTLY real hardware readings only (`--` until real packets arrive).
 * - Fields 03–09:
 *   7 clearly labeled SIMULATED demo scenarios (Drought, Cloudburst, Monsoon,
 *   Heatwave, Recovery, Approaching Storm, Irrigation Watch) with real-looking trends.
 */
export const FarmerFieldSection: React.FC<FarmerFieldSectionProps> = ({ data }) => {
  const {
    backendReachable,
    loading,
    discovering,
    discoveryResult,
    discoveryError,
    liveFields,
    selectedPlotId,
    setSelectedPlotId,
    refresh,
    runDeviceDiscovery,
  } = data;

  const { ref, inView } = useSlideInView(0.14);
  const [refreshFeedback, setRefreshFeedback] = useState<string | null>(null);

  const field = useMemo(
    () => liveFields.find((f) => f.plot_id === selectedPlotId) ?? liveFields[0],
    [liveFields, selectedPlotId]
  );

  const isSimulated = Boolean(field.is_simulated);
  const reading = field.reading;
  const hasReading = field.has_live_packet && reading !== null;
  const isLiveHardware = !isSimulated && field.connection_status === 'LIVE' && hasReading;

  // ESP8266 (Field 02) has NO rain sensor fitted & NO BME280 unless physically present
  const rainFitted = field.rain_present !== false;
  const bmeFitted =
    hasReading &&
    reading.temperature !== null &&
    reading.humidity !== null &&
    field.bme_present !== false;

  const isPlot2NoBme = field.plot_id === 'plot_2' && field.bme_present !== true;

  const chartData = useMemo(() => {
    if (!field.history || field.history.length < 2) return [];
    return field.history.map((pt) => ({
      time: new Date(pt.timestamp * 1000).toLocaleTimeString([], {
        hour: '2-digit',
        minute: '2-digit',
      }),
      soil: pt.soil_moisture,
    }));
  }, [field.history]);

  const metrics = [
    {
      key: 'soil',
      label: 'Soil Moisture',
      unit: '%',
      icon: Droplets,
      value: hasReading && reading.soil_moisture !== null ? reading.soil_moisture.toFixed(1) : '--',
      sub: hasReading
        ? `Dry alert ≤ ${field.thresholds.drought_moisture_pct}%`
        : 'Waiting for sensor',
      active: hasReading && reading.soil_moisture !== null,
      unavailable: false,
      dir: 'scale',
    },
    {
      key: 'rain',
      label: 'Rainfall',
      unit: 'mm',
      icon: CloudRain,
      value:
        rainFitted && hasReading && reading.rainfall_mm !== null
          ? reading.rainfall_mm.toFixed(1)
          : '--',
      sub: !rainFitted
        ? 'No rain sensor on ESP8266'
        : hasReading
        ? reading.rain_detected
          ? 'Rain detected now'
          : 'No surface rain'
        : 'Waiting for sensor',
      active: rainFitted && hasReading && reading.rainfall_mm !== null,
      unavailable: !rainFitted,
      dir: 'pop-tilt',
    },
    {
      key: 'temp',
      label: 'Temperature',
      unit: '°C',
      icon: Thermometer,
      value: bmeFitted && reading.temperature !== null ? reading.temperature.toFixed(1) : '--',
      sub: isPlot2NoBme
        ? 'Not fitted on ESP8266'
        : bmeFitted
        ? `Heat alert ≥ ${field.thresholds.heatwave_temp_c}°C`
        : 'Waiting for sensor',
      active: bmeFitted && reading.temperature !== null,
      unavailable: isPlot2NoBme,
      dir: 'drop',
    },
    {
      key: 'humidity',
      label: 'Humidity',
      unit: '% RH',
      icon: Wind,
      value: bmeFitted && reading.humidity !== null ? reading.humidity.toFixed(0) : '--',
      sub: isPlot2NoBme
        ? 'Not fitted on ESP8266'
        : bmeFitted
        ? 'Air moisture'
        : 'Waiting for sensor',
      active: bmeFitted && reading.humidity !== null,
      unavailable: isPlot2NoBme,
      dir: 'scale',
    },
    {
      key: 'pressure',
      label: 'Pressure',
      unit: 'hPa',
      icon: Gauge,
      value: bmeFitted && reading.pressure !== null ? reading.pressure.toFixed(0) : '--',
      sub: isPlot2NoBme
        ? 'Not fitted on ESP8266'
        : bmeFitted
        ? 'Barometric reading'
        : 'Waiting for sensor',
      active: bmeFitted && reading.pressure !== null,
      unavailable: isPlot2NoBme,
      dir: 'pop-tilt',
    },
  ];

  const handleManualRefresh = async () => {
    setRefreshFeedback(null);
    await refresh();
    setRefreshFeedback(
      `Checked ${new Date().toLocaleTimeString([], {
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
      })}`
    );
  };

  return (
    <section
      id="act-field"
      ref={ref}
      data-in={inView}
      className="relative z-10 flex min-h-[100svh] flex-col justify-center px-6 py-24 sm:px-10 lg:px-16"
    >
      <div className="mx-auto w-full max-w-[1380px]">
        {/* Header Row */}
        <div className="flex flex-col justify-between gap-5 lg:flex-row lg:items-end">
          <div className="slide-item" data-dir="left" style={{ '--delay': '30ms' } as React.CSSProperties}>
            <p className="eyebrow text-[#e7c778]">05 · Field Readings (2 Live Nodes + 7 Simulated)</p>
            <h2 className="display-headline mt-2 text-[clamp(2.3rem,4.6vw,4.4rem)] text-[#f4efe6] [text-shadow:0_4px_24px_rgba(0,0,0,0.48)]">
              {field.field_label} — {field.district}
            </h2>
            <div className="mt-2 flex flex-wrap items-center gap-3 text-xs text-[#e8e3d9]">
              <span className="inline-flex items-center gap-1.5">
                {isSimulated ? (
                  <FlaskConical size={13} className="text-[#9ec5ff]" />
                ) : isLiveHardware ? (
                  <Radio size={13} className="text-[#56b576]" />
                ) : (
                  <CloudOff size={13} className="text-[#e7c778]" />
                )}
                <span
                  className={
                    isSimulated
                      ? 'font-medium text-[#b5d3ff]'
                      : isLiveHardware
                      ? 'font-medium text-[#7fd49a]'
                      : 'font-medium text-[#e7c778]'
                  }
                >
                  {isSimulated
                    ? `SIMULATED · ${field.scenario_label ?? 'Demo scenario'}`
                    : isLiveHardware
                    ? 'LIVE HARDWARE'
                    : field.connection_status === 'STALE'
                    ? 'STALE'
                    : backendReachable
                    ? 'Waiting for real device'
                    : 'Backend offline'}
                </span>
              </span>
              <span>·</span>
              <span>{field.crop}</span>
              <span>·</span>
              <span className="font-mono-tech">
                {isSimulated
                  ? 'Demo dataset'
                  : `Updated: ${formatUpdatedTime(field.last_received_at)}${
                      field.age_seconds !== null ? ` (${formatAge(field.age_seconds)})` : ''
                    }`}
              </span>
              {!isSimulated && (
                <>
                  <span>·</span>
                  <span className="inline-flex items-center gap-1.5 font-mono-tech text-[10px] text-[#7fd49a]">
                    <span className="h-1.5 w-1.5 animate-pulse rounded-full bg-[#56b576]" />
                    Auto-sync 2s
                  </span>
                </>
              )}
            </div>
          </div>

          <div
            className="slide-item flex flex-wrap items-center gap-2.5"
            data-dir="right"
            style={{ '--delay': '110ms' } as React.CSSProperties}
          >
            <button
              type="button"
              onClick={() => void runDeviceDiscovery()}
              disabled={discovering}
              className="eyebrow inline-flex items-center gap-2 bg-[#c89b3c] px-4 py-2.5 text-[10px] text-[#0e1410] transition-colors hover:bg-[#e7c778] disabled:opacity-60"
            >
              <Radar size={13} className={discovering ? 'animate-spin' : ''} />
              {discovering ? 'Scanning…' : 'Check for Device'}
            </button>

            <button
              type="button"
              onClick={() => void handleManualRefresh()}
              disabled={loading}
              className="widget-glass eyebrow inline-flex items-center gap-2 px-3.5 py-2.5 text-[10px] text-[#f4efe6] disabled:opacity-50"
              aria-label="Refresh readings"
            >
              <RefreshCw size={12} className={loading ? 'animate-spin' : ''} />
              Refresh
            </button>
          </div>
        </div>

        {/* 9-Field Selector Strip — Real 01–02 vs Simulated 03–09 */}
        <div
          className="slide-item mt-6 flex flex-wrap gap-2"
          style={{ '--delay': '150ms' } as React.CSSProperties}
          role="tablist"
          aria-label="Select agricultural field"
        >
          {liveFields.map((f) => {
            const selected = f.plot_id === selectedPlotId;
            const sim = Boolean(f.is_simulated);
            const dotColor = sim
              ? f.scenario_tone === 'alert'
                ? 'bg-[#e5a86b]'
                : f.scenario_tone === 'warn'
                ? 'bg-[#e7c778]'
                : 'bg-[#8dbbff]'
              : f.connection_status === 'LIVE'
              ? 'bg-[#56b576]'
              : 'bg-[#c89b3c]/70';

            return (
              <button
                key={f.plot_id}
                type="button"
                role="tab"
                aria-selected={selected}
                onClick={() => setSelectedPlotId(f.plot_id)}
                className={`inline-flex items-center gap-2 border px-3 py-1.5 text-xs transition-all ${
                  selected
                    ? 'border-[#e7c778] bg-[#f4efe6] font-medium text-[#0e1410] scale-[1.03]'
                    : 'widget-glass-soft text-[#f4efe6]/88 hover:border-[#e7c778]/50'
                }`}
              >
                <span className={`h-1.5 w-1.5 rounded-full ${dotColor}`} />
                <span>{f.field_label}</span>
                <span
                  className={`font-mono-tech text-[9px] uppercase ${
                    selected
                      ? sim
                        ? 'text-[#31558a]'
                        : 'text-[#285c3a]'
                      : sim
                      ? 'text-[#9ec5ff]'
                      : 'text-[#e7c778]'
                  }`}
                >
                  {f.plot_id === 'plot_1' ? 'ESP32' : f.plot_id === 'plot_2' ? 'ESP8266' : 'SIM'}
                </span>
              </button>
            );
          })}
        </div>

        {/* 5 BIG TRANSLUCENT READOUT TILES */}
        <div className="mt-6 grid gap-3 sm:grid-cols-2 lg:grid-cols-5">
          {metrics.map((m, idx) => {
            const Icon = m.icon;
            return (
              <div
                key={m.key}
                className="slide-item pop-tile widget-glass flex flex-col justify-between p-6 sm:p-7"
                data-dir={m.dir}
                style={{ '--delay': `${200 + idx * 75}ms` } as React.CSSProperties}
              >
                <div className="flex items-center justify-between text-[#e2e0d6]">
                  <span className="eyebrow text-[10px]">{m.label}</span>
                  <Icon
                    size={17}
                    className={
                      m.active
                        ? isSimulated
                          ? 'text-[#9ec5ff]'
                          : 'text-[#7fd49a]'
                        : m.unavailable
                        ? 'text-[#f4efe6]/35'
                        : 'text-[#e7c778]'
                    }
                  />
                </div>

                <div className="mt-7 flex items-baseline gap-2">
                  <span
                    className={`font-mono-tech text-[clamp(2.8rem,4.5vw,4rem)] leading-none tracking-tight ${
                      m.active ? 'text-[#f4efe6] [text-shadow:0_2px_12px_rgba(0,0,0,0.4)]' : 'text-[#f4efe6]/45'
                    }`}
                  >
                    {m.value}
                  </span>
                  <span className="font-mono-tech text-sm text-[#e7c778]">{m.unit}</span>
                </div>

                <div className="mt-5 flex items-center gap-2 border-t border-[#f4efe6]/14 pt-3">
                  <span
                    className={`h-1.5 w-1.5 rounded-full ${
                      m.active
                        ? isSimulated
                          ? 'bg-[#8dbbff]'
                          : 'bg-[#56b576]'
                        : m.unavailable
                        ? 'bg-[#f4efe6]/30'
                        : 'bg-[#c89b3c]'
                    }`}
                  />
                  <span className="text-[11px] text-[#e2e0d6]">{m.sub}</span>
                </div>
              </div>
            );
          })}
        </div>

        {/* Discovery Output (shows ONLY when user runs Check for Device) */}
        {(discoveryError || discoveryResult) && (
          <div className="widget-glass mt-4 px-5 py-4 text-xs">
            {discoveryError && (
              <div className="flex items-start gap-2.5 text-[#f4efe6]">
                <XCircle size={15} className="mt-0.5 shrink-0 text-[#e5a86b]" />
                <span>{discoveryError}</span>
              </div>
            )}

            {discoveryResult && (
              <div className="space-y-3">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    {discoveryResult.overall_status === 'DEVICE_RECEIVING_DATA' ? (
                      <CheckCircle2 size={15} className="text-[#56b576]" />
                    ) : (
                      <AlertTriangle size={15} className="text-[#e7c778]" />
                    )}
                    <span className="eyebrow text-[10px] text-[#e7c778]">
                      {discoveryResult.overall_status.replace(/_/g, ' ')}
                    </span>
                    <span className="text-[#f4efe6]">— {discoveryResult.headline}</span>
                  </div>
                  <span className="font-mono-tech text-[10px] text-[#d2d6c8]">
                    UDP:{discoveryResult.udp_discovery.port}{' '}
                    {discoveryResult.udp_discovery.listener_active ? 'listening' : 'inactive'}
                  </span>
                </div>

                <div className="grid gap-3 md:grid-cols-2">
                  {discoveryResult.devices.map((dev) => (
                    <div
                      key={dev.plot_id}
                      className="border-l-2 border-[#c89b3c] bg-[#0e1410]/70 px-4 py-2.5"
                    >
                      <div className="flex items-baseline justify-between gap-2">
                        <span className="font-medium text-[#f4efe6]">
                          {dev.field_label} ({dev.node_id})
                        </span>
                        <span className="eyebrow text-[9px] text-[#e7c778]">
                          {dev.status.replace(/_/g, ' ')}
                        </span>
                      </div>
                      <p className="mt-1 text-[11px] text-[#d2d6c8]">{dev.summary}</p>
                    </div>
                  ))}
                </div>

                {discoveryResult.guidance.length > 0 && (
                  <div className="flex flex-wrap gap-x-6 gap-y-1 text-[11px] text-[#d2d6c8]">
                    {discoveryResult.guidance.map((g) => (
                      <span key={g} className="inline-flex items-center gap-1.5">
                        <Usb size={12} className="text-[#c89b3c]" />
                        {g}
                      </span>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        )}

        {/* History + Quick Link to AI Voice Alert */}
        <div
          className="slide-item mt-4 grid gap-3 lg:grid-cols-12"
          style={{ '--delay': '520ms' } as React.CSSProperties}
        >
          <div className="widget-glass px-6 py-4 lg:col-span-8">
            <div className="flex items-center justify-between">
              <span className="eyebrow text-[10px] text-[#e2e0d6]">
                {isSimulated ? 'Simulated Soil Moisture Trend' : 'Recorded Soil Trend'}
              </span>
              <span className="font-mono-tech text-[10px] text-[#d2d6c8]">
                {chartData.length >= 2
                  ? `${chartData.length} points (${isSimulated ? 'Demo' : 'Live'})`
                  : refreshFeedback || 'Needs 2+ live readings'}
              </span>
            </div>
            {chartData.length >= 2 ? (
              <div className="mt-3 h-[115px] w-full">
                <ResponsiveContainer width="100%" height="100%">
                  <AreaChart data={chartData} margin={{ top: 4, right: 6, left: -24, bottom: 0 }}>
                    <defs>
                      <linearGradient id="soilTrendGrad" x1="0" y1="0" x2="0" y2="1">
                        <stop
                          offset="5%"
                          stopColor={isSimulated ? '#8dbbff' : '#6eb583'}
                          stopOpacity={0.38}
                        />
                        <stop
                          offset="95%"
                          stopColor={isSimulated ? '#8dbbff' : '#6eb583'}
                          stopOpacity={0.02}
                        />
                      </linearGradient>
                    </defs>
                    <CartesianGrid strokeDasharray="3 3" stroke="rgba(244,239,230,0.12)" />
                    <XAxis dataKey="time" tick={{ fontSize: 9, fill: '#d2d6c8' }} />
                    <YAxis tick={{ fontSize: 9, fill: '#d2d6c8' }} />
                    <Tooltip
                      contentStyle={{
                        backgroundColor: '#0a0f0c',
                        border: '1px solid rgba(200,155,60,0.5)',
                        color: '#f4efe6',
                        fontSize: 11,
                      }}
                    />
                    <Area
                      type="monotone"
                      dataKey="soil"
                      name="Soil %"
                      stroke={isSimulated ? '#8dbbff' : '#6eb583'}
                      strokeWidth={2}
                      fill="url(#soilTrendGrad)"
                    />
                  </AreaChart>
                </ResponsiveContainer>
              </div>
            ) : (
              <p className="mt-3 text-xs text-[#e2e0d6]">
                Waiting for Field 01 / Field 02 hardware data. Try selecting Field 03–09 above to preview simulated disaster trends.
              </p>
            )}
          </div>

          <div className="widget-glass flex flex-col justify-between gap-3 px-6 py-4 lg:col-span-4">
            <div>
              <span className="eyebrow text-[10px] text-[#e7c778]">Disaster Alert Call</span>
              <p className="mt-1.5 text-xs leading-relaxed text-[#e8e3d9]">
                Save a mobile number to receive AI voice warnings in{' '}
                <strong className="text-[#f4efe6]">{field.language_name}</strong> or English.
              </p>
            </div>
            <button
              type="button"
              onClick={() => smoothScrollToId('act-voice')}
              className="eyebrow w-full bg-[#316e48] px-4 py-2.5 text-[10px] text-[#f4efe6] transition-colors hover:bg-[#3e8558]"
            >
              Open Voice Call Tab →
            </button>
          </div>
        </div>
      </div>
    </section>
  );
};
