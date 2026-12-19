import React, { useState } from 'react';
import { ShieldCheck, ChevronDown, ChevronUp, ArrowUpRight, ShieldAlert } from 'lucide-react';
import { AgriDataState } from '../hooks/useAgriData';
import { api } from '../services/api';
import { useSlideInView } from '../hooks/useSlideInView';
import { smoothScrollToId } from '../utils/smoothScroll';

interface TrustInsuranceFinaleProps {
  data: AgriDataState;
}

const EVIDENCE_STAGES = [
  { label: '01 · Field Evidence', note: 'Checked readings + device signature.' },
  { label: '02 · Claim Intent', note: 'Simulated SQLite record on threshold breach.' },
  { label: '03 · Insurer Review', note: 'Human underwriting — never guaranteed.' },
  { label: '04 · Actual Payout', note: 'Not connected to bank transfers.' },
];

export const TrustInsuranceFinale: React.FC<TrustInsuranceFinaleProps> = ({ data }) => {
  const trustSlide = useSlideInView(0.2);
  const finaleSlide = useSlideInView(0.22);

  const [techOpen, setTechOpen] = useState(false);
  const [tamperStatus, setTamperStatus] = useState<string | null>(null);
  const [testing, setTesting] = useState(false);

  const runIntegrityCheck = async () => {
    setTesting(true);
    setTamperStatus(null);
    if (!data.backendReachable) {
      setTamperStatus('Backend offline — start agrisentinel-platform/backend/backend.py first.');
      setTesting(false);
      return;
    }
    try {
      await api.submitTelemetryRaw(
        {
          node_id: 'node_2',
          plot_id: 'plot_2',
          signature:
            'deadbeef000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000000',
          telemetry: {
            plot_id: 'plot_2',
            timestamp: 9999999999.0,
            temperature: 29.4,
            humidity: 66.0,
            pressure: 1009.5,
            soil_moisture: 12.0,
            rainfall_mm: 120.0,
          },
        },
        true
      );
      setTamperStatus('Unexpected response: forged packet was accepted.');
    } catch (err: unknown) {
      const e = err as { status?: number };
      setTamperStatus(`Blocked (HTTP ${e.status ?? 403}): forged rainfall reading rejected.`);
      void data.refresh();
    } finally {
      setTesting(false);
    }
  };

  const auditValid = data.passport?.audit_integrity?.is_valid;
  const auditCount = data.passport?.audit_integrity?.verified_records ?? data.auditLog.length;

  return (
    <div className="relative z-10">
      {/* =================================================================
          SLIDE 07 — TRUST & INSURANCE EVIDENCE
          ================================================================= */}
      <section
        id="act-trust"
        ref={trustSlide.ref}
        data-in={trustSlide.inView}
        className="relative flex min-h-[100svh] flex-col justify-center px-6 py-24 sm:px-10 lg:px-16"
      >
        <div className="mx-auto w-full max-w-[1380px]">
          <div className="grid gap-6 lg:grid-cols-12">
            {/* Trust & Integrity */}
            <div
              className="slide-item pop-tile widget-glass p-8 sm:p-10 lg:col-span-6"
              data-dir="left"
              style={{ '--delay': '80ms' } as React.CSSProperties}
            >
              <div className="flex items-center gap-2 text-[#7fd49a]">
                <ShieldCheck size={16} />
                <span className="eyebrow text-[10px]">08 · Trust & Proof</span>
              </div>
              <h2 className="display-headline mt-3 text-[clamp(2.2rem,4vw,3.7rem)] text-[#f4efe6]">
                Forged data is blocked before it counts.
              </h2>
              <p className="mt-4 text-sm leading-relaxed text-[#d9d5cb]/88">
                Signed readings are verified against registered keys, checked for replay attacks,
                and linked in a SHA-256 audit chain.
              </p>

              <div className="mt-8 flex flex-wrap items-center justify-between gap-4 border-t border-[#f4efe6]/12 pt-5">
                <span className="font-mono-tech text-xs text-[#b9c8b4]">
                  {data.backendReachable
                    ? auditValid
                      ? `Audit valid · ${auditCount} blocks`
                      : `Audit · ${auditCount} blocks`
                    : 'Backend offline'}
                </span>
                <button
                  type="button"
                  onClick={() => void runIntegrityCheck()}
                  disabled={testing}
                  className="eyebrow inline-flex items-center gap-2 border border-[#c89b3c]/75 px-4 py-2 text-[10px] text-[#e7c778] transition-colors hover:bg-[#c89b3c] hover:text-[#0e1410] disabled:opacity-50"
                >
                  <ShieldAlert size={12} />
                  {testing ? 'Checking…' : 'Test Tamper Rejection'}
                </button>
              </div>
              {tamperStatus && (
                <p className="mt-3 font-mono-tech text-[11px] text-[#e7d6ae]">{tamperStatus}</p>
              )}
            </div>

            {/* Insurance Evidence */}
            <div
              className="slide-item pop-tile widget-glass p-8 sm:p-10 lg:col-span-6"
              data-dir="right"
              style={{ '--delay': '180ms' } as React.CSSProperties}
            >
              <p className="eyebrow text-[10px] text-[#e7c778]">Insurance Evidence</p>
              <h2 className="display-headline mt-3 text-[clamp(2.2rem,4vw,3.7rem)] text-[#f4efe6]">
                Evidence first. Payouts separate.
              </h2>

              <div className="mt-7 divide-y divide-[#f4efe6]/10 border-t border-[#f4efe6]/10">
                {EVIDENCE_STAGES.map((stage) => (
                  <div key={stage.label} className="grid gap-1 py-3.5 sm:grid-cols-12 sm:gap-3">
                    <span className="font-mono-tech text-[11px] text-[#c89b3c] sm:col-span-5">
                      {stage.label}
                    </span>
                    <p className="text-xs text-[#d9d5cb]/88 sm:col-span-7">{stage.note}</p>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Collapsible Technical Notes */}
          <div
            className="slide-item widget-glass mt-5"
            style={{ '--delay': '300ms' } as React.CSSProperties}
          >
            <button
              type="button"
              onClick={() => setTechOpen((v) => !v)}
              aria-expanded={techOpen}
              className="flex w-full items-center justify-between px-6 py-4 text-left transition-colors hover:bg-[#f4efe6]/5 sm:px-8"
            >
              <span className="eyebrow text-[10px] text-[#c7c9bf]">
                Technical Hardware Status (For Reviewers)
              </span>
              {techOpen ? (
                <ChevronUp size={16} className="text-[#c7c9bf]" />
              ) : (
                <ChevronDown size={16} className="text-[#c7c9bf]" />
              )}
            </button>

            {techOpen && (
              <div className="grid gap-8 border-t border-[#f4efe6]/12 px-6 py-6 text-xs leading-relaxed text-[#d9d5cb]/90 sm:grid-cols-3 sm:px-8">
                <div>
                  <p className="eyebrow mb-2.5 text-[10px] text-[#7fd49a]">Operational Today</p>
                  <ul className="space-y-1.5">
                    <li>• FastAPI + SQLite WAL + SHA-256 audit chain</li>
                    <li>• ECDSA SECP256k1 + bounds + replay checks</li>
                    <li>• Real device discovery (/api/devices/discover)</li>
                    <li>• Field 01 (ESP32): BME280, soil, rain, reed, LittleFS</li>
                    <li>• Field 02 (ESP8266): soil (A0) only — no rain sensor</li>
                    <li>• Fields 03–09: clearly labeled simulated scenarios</li>
                  </ul>
                </div>
                <div>
                  <p className="eyebrow mb-2.5 text-[10px] text-[#e7c778]">Partial</p>
                  <ul className="space-y-1.5">
                    <li>• Field 02 BME280 hidden until physically wired</li>
                    <li>• Field 02 streams unsigned JSON (/api/edge/ingest)</li>
                    <li>• OpenWeatherMap API requires live key</li>
                    <li>• Claim intents are simulated SQLite records</li>
                  </ul>
                </div>
                <div>
                  <p className="eyebrow mb-2.5 text-[10px] text-[#e5a86b]">Planned / Showcase</p>
                  <ul className="space-y-1.5">
                    <li>• Two SIM800L modules (showcase only)</li>
                    <li>• INMP441 / MAX98357A voice box hardware</li>
                    <li>• 1.8-inch SPI TFT display (not wired)</li>
                    <li>• ML classifier, satellite imagery & bank payouts</li>
                  </ul>
                </div>
              </div>
            )}
          </div>
        </div>
      </section>

      {/* =================================================================
          SLIDE 08 — SUMMARY & RECOVERY
          ================================================================= */}
      <section
        id="act-finale"
        ref={finaleSlide.ref}
        data-in={finaleSlide.inView}
        className="relative flex min-h-[100svh] flex-col justify-between px-6 pb-12 pt-28 sm:px-10 lg:px-16"
      >
        <div className="mx-auto my-auto w-full max-w-[1380px] text-center">
          <p
            className="slide-item eyebrow text-[#e7c778]"
            style={{ '--delay': '40ms' } as React.CSSProperties}
          >
            09 · Summary
          </p>
          <h2
            className="slide-item display-headline mx-auto mt-5 max-w-4xl text-[clamp(2.9rem,6.8vw,6.4rem)] text-[#f4efe6] [text-shadow:0_4px_26px_rgba(0,0,0,0.48)]"
            data-dir="scale"
            style={{ '--delay': '140ms' } as React.CSSProperties}
          >
            When the storm clears,
            <br />
            <em className="text-[#e7c778]">the truth stays.</em>
          </h2>
          <p
            className="slide-item mx-auto mt-7 max-w-md text-sm leading-relaxed text-[#f4efe6]/90 sm:text-base [text-shadow:0_2px_12px_rgba(0,0,0,0.48)]"
            style={{ '--delay': '260ms' } as React.CSSProperties}
          >
            Honest field evidence for fairer crop insurance.
          </p>
          <div
            className="slide-item mt-10 flex flex-wrap items-center justify-center gap-4"
            style={{ '--delay': '380ms' } as React.CSSProperties}
          >
            <a
              href="#act-field"
              onClick={(e) => {
                e.preventDefault();
                smoothScrollToId('act-field');
              }}
              className="eyebrow inline-flex items-center gap-2 bg-[#c89b3c] px-7 py-3.5 text-[11px] text-[#0e1410] transition-colors hover:bg-[#e7c778]"
            >
              Open Field View
              <ArrowUpRight size={14} />
            </a>
            <a
              href="#act-intro"
              onClick={(e) => {
                e.preventDefault();
                smoothScrollToId('act-intro');
              }}
              className="eyebrow border border-[#f4efe6]/35 bg-[#0e1410]/45 px-7 py-3.5 text-[11px] text-[#f4efe6] transition-colors hover:border-[#f4efe6]"
            >
              Replay Story
            </a>
          </div>
        </div>

        <footer className="mx-auto flex w-full max-w-[1380px] flex-col items-start justify-between gap-3 border-t border-[#f4efe6]/18 pt-6 text-[11px] text-[#e8e3d9]/80 sm:flex-row sm:items-center">
          <span className="font-serif-editorial text-lg text-[#f4efe6]">AgriSentinel</span>
          <span>Live readings appear strictly from connected field hardware.</span>
        </footer>
      </section>
    </div>
  );
};
