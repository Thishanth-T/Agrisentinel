import React, { useMemo } from 'react';
import { Sun, CloudRain, Thermometer, CloudOff, AlertTriangle, CheckCircle2, FlaskConical } from 'lucide-react';
import { AgriDataState } from '../hooks/useAgriData';
import { useSlideInView } from '../hooks/useSlideInView';

interface RiskSectionProps {
  data: AgriDataState;
}

/**
 * SLIDE 06 — DEDICATED RISK & THRESHOLDS VIEW
 * Supports both the 2 real hardware fields (no fake numbers) and the 7 simulated
 * disaster/normal scenarios, with accurate sensor availability (Field 02 has no rain/BME).
 */
export const RiskSection: React.FC<RiskSectionProps> = ({ data }) => {
  const { ref, inView } = useSlideInView(0.18);

  const field = useMemo(
    () => data.liveFields.find((f) => f.plot_id === data.selectedPlotId) ?? data.liveFields[0],
    [data.liveFields, data.selectedPlotId]
  );

  const isSimulated = Boolean(field.is_simulated);
  const reading = field.reading;
  const hasReading = field.has_live_packet && reading !== null;
  const weather = field.weather_context;
  const rainFitted = field.rain_present !== false;
  const bmeFitted =
    hasReading &&
    reading.temperature !== null &&
    field.bme_present !== false;

  const risks = [
    {
      key: 'drought',
      title: 'Drought / Dry Soil',
      icon: Sun,
      triggerLabel: `Alert when ≤ ${field.thresholds.drought_moisture_pct}%`,
      current: hasReading && reading.soil_moisture !== null ? `${reading.soil_moisture.toFixed(1)}%` : '--',
      breached:
        hasReading &&
        reading.soil_moisture !== null &&
        reading.soil_moisture <= field.thresholds.drought_moisture_pct,
      pctFill:
        hasReading && reading.soil_moisture !== null
          ? Math.min(100, Math.max(0, reading.soil_moisture))
          : 0,
      hasData: hasReading && reading.soil_moisture !== null,
      unitNote: 'Soil moisture',
      dir: 'scale',
    },
    {
      key: 'flood',
      title: 'Flood / Heavy Rain',
      icon: CloudRain,
      triggerLabel: `Alert when ≥ ${field.thresholds.flood_rain_mm} mm`,
      current:
        rainFitted && hasReading && reading.rainfall_mm !== null
          ? `${reading.rainfall_mm.toFixed(1)} mm`
          : '--',
      breached:
        rainFitted &&
        hasReading &&
        reading.rainfall_mm !== null &&
        reading.rainfall_mm >= field.thresholds.flood_rain_mm,
      pctFill:
        rainFitted && hasReading && reading.rainfall_mm !== null
          ? Math.min(100, Math.max(0, (reading.rainfall_mm / (field.thresholds.flood_rain_mm * 1.4)) * 100))
          : 0,
      hasData: rainFitted && hasReading && reading.rainfall_mm !== null,
      unitNote: !rainFitted ? 'No rain sensor on ESP8266' : 'Measured rainfall',
      dir: 'pop-tilt',
    },
    {
      key: 'heat',
      title: 'Heatwave Stress',
      icon: Thermometer,
      triggerLabel: `Alert when ≥ ${field.thresholds.heatwave_temp_c}°C`,
      current:
        bmeFitted && reading.temperature !== null ? `${reading.temperature.toFixed(1)}°C` : '--',
      breached:
        bmeFitted &&
        reading.temperature !== null &&
        reading.temperature >= field.thresholds.heatwave_temp_c,
      pctFill:
        bmeFitted && reading.temperature !== null
          ? Math.min(100, Math.max(0, ((reading.temperature - 10) / 45) * 100))
          : 0,
      hasData: bmeFitted && reading.temperature !== null,
      unitNote:
        field.plot_id === 'plot_2' && field.bme_present !== true
          ? 'Sensor not fitted on ESP8266'
          : 'Air temperature',
      dir: 'drop',
    },
  ];

  const anyBreach = risks.some((r) => r.breached);

  return (
    <section
      id="act-risk"
      ref={ref}
      data-in={inView}
      className="relative z-10 flex min-h-[100svh] flex-col justify-center px-6 py-24 sm:px-10 lg:px-16"
    >
      <div className="mx-auto w-full max-w-[1380px]">
        {/* Header */}
        <div className="flex flex-col justify-between gap-6 lg:flex-row lg:items-end">
          <div className="slide-item" data-dir="left" style={{ '--delay': '30ms' } as React.CSSProperties}>
            <p className="eyebrow text-[#e5a86b]">06 · Risk Thresholds</p>
            <h2 className="display-headline mt-2 text-[clamp(2.4rem,5vw,4.8rem)] text-[#f4efe6] [text-shadow:0_4px_24px_rgba(0,0,0,0.48)]">
              When does a reading become an alert?
            </h2>
          </div>

          <div
            className="slide-item widget-glass inline-flex items-center gap-2.5 px-4 py-2.5 text-xs"
            data-dir="right"
            style={{ '--delay': '120ms' } as React.CSSProperties}
          >
            {isSimulated && <FlaskConical size={14} className="text-[#9ec5ff]" />}
            {anyBreach ? (
              <>
                <AlertTriangle size={15} className="text-[#e5a86b]" />
                <span className="font-medium text-[#e5a86b]">
                  {field.field_label} · Alert threshold crossed{isSimulated ? ' (Simulated)' : ''}
                </span>
              </>
            ) : hasReading ? (
              <>
                <CheckCircle2 size={15} className="text-[#56b576]" />
                <span className="font-medium text-[#7fd49a]">
                  {field.field_label} within limits{isSimulated ? ' (Simulated)' : ''}
                </span>
              </>
            ) : (
              <>
                <CloudOff size={15} className="text-[#e7c778]" />
                <span className="text-[#e7c778]">{field.field_label} · Waiting for live reading</span>
              </>
            )}
          </div>
        </div>

        {/* 3 Big Translucent Risk Gauge Cards */}
        <div className="mt-10 grid gap-5 lg:grid-cols-3">
          {risks.map((r, idx) => {
            const Icon = r.icon;
            return (
              <div
                key={r.key}
                className="slide-item pop-tile widget-glass flex flex-col justify-between p-7"
                data-dir={r.dir}
                style={{ '--delay': `${180 + idx * 95}ms` } as React.CSSProperties}
              >
                <div className="flex items-center justify-between">
                  <span className="eyebrow text-[10px] text-[#e7c778]">{r.title}</span>
                  <Icon size={18} className={r.breached ? 'text-[#e5a86b]' : 'text-[#e2e0d6]'} />
                </div>

                <div className="mt-8">
                  <span className="block text-[11px] uppercase tracking-wider text-[#d2d6c8]">
                    {isSimulated ? 'Simulated Reading' : 'Current Reading'}
                  </span>
                  <p
                    className={`font-mono-tech mt-1 text-[clamp(2.8rem,4.5vw,4.2rem)] leading-none ${
                      r.breached
                        ? 'text-[#e5a86b]'
                        : r.hasData
                        ? 'text-[#f4efe6]'
                        : 'text-[#f4efe6]/45'
                    }`}
                  >
                    {r.current}
                  </p>
                </div>

                <div className="mt-6">
                  <div className="h-2 w-full bg-[#f4efe6]/14">
                    <div
                      className={`h-full transition-all duration-700 ${
                        r.breached
                          ? 'bg-[#e5a86b]'
                          : isSimulated
                          ? 'bg-[#8dbbff]'
                          : 'bg-[#6eb583]'
                      }`}
                      style={{ width: `${r.pctFill}%` }}
                    />
                  </div>
                  <div className="mt-3 flex items-center justify-between text-xs">
                    <span className="text-[#d2d6c8]">{r.unitNote}</span>
                    <span className="font-mono-tech text-[#f4efe6]">{r.triggerLabel}</span>
                  </div>
                </div>
              </div>
            );
          })}
        </div>

        {/* Dedicated External Weather Row */}
        <div
          className="slide-item widget-glass mt-5 flex flex-col justify-between gap-4 px-7 py-5 sm:flex-row sm:items-center"
          style={{ '--delay': '480ms' } as React.CSSProperties}
        >
          <div>
            <span className="eyebrow text-[10px] text-[#d2d6c8]">External Weather Check</span>
            <p className="mt-1 text-sm text-[#f4efe6]">
              {weather?.is_live
                ? `OpenWeatherMap Live · ${weather.temperature_c.toFixed(1)}°C · ${weather.rain_1h_mm.toFixed(1)} mm rain (1h) · ${weather.humidity_pct.toFixed(0)}% humidity`
                : 'Not connected — no external weather readings shown until live API key is configured.'}
            </p>
          </div>
          <span
            className={`eyebrow shrink-0 border px-3 py-1.5 text-[10px] ${
              weather?.is_live
                ? 'border-[#56b576]/50 text-[#7fd49a]'
                : 'border-[#f4efe6]/20 text-[#d2d6c8]'
            }`}
          >
            {weather?.is_live ? 'Live API' : 'Offline'}
          </span>
        </div>
      </div>
    </section>
  );
};
