import React, { useEffect, useRef, useState } from 'react';
import { PhoneCall, Volume2, Square, Save, CheckCircle2, AlertTriangle, Radio } from 'lucide-react';
import { AgriDataState } from '../hooks/useAgriData';
import { FARMER_TRANSLATIONS } from '../data/translations';
import { SupportedLanguage, VoiceCallLogItem, VoiceCallResult, VoiceContact } from '../types/agrisentinel';
import { api } from '../services/api';
import { useSlideInView } from '../hooks/useSlideInView';

interface VoiceCallSectionProps {
  data: AgriDataState;
}

const LANG_OPTIONS: { code: SupportedLanguage; bcp47: string; label: string }[] = [
  { code: 'en', bcp47: 'en-IN', label: 'English' },
  { code: 'ta', bcp47: 'ta-IN', label: 'தமிழ் (Tamil)' },
  { code: 'te', bcp47: 'te-IN', label: 'తెలుగు (Telugu)' },
  { code: 'hi', bcp47: 'hi-IN', label: 'हिन्दी (Hindi)' },
];

const DISASTER_TYPES = [
  { id: 'CLOUDBURST_FLOOD', label: 'Heavy Rain / Flood' },
  { id: 'SEVERE_DROUGHT', label: 'Severe Drought' },
  { id: 'EXTREME_HEATWAVE', label: 'Heatwave Warning' },
];

/**
 * SLIDE 07 — AI VOICE CALL & DISASTER ALERTS TAB
 * - Save farmer's mobile number + preferred language per field in backend (voice_contacts.json).
 * - Trigger an AI voice call warning in the farmer's chosen language when a disaster hits.
 * - Preview the spoken AI alert right in the browser (pre-recorded MP3 / backend gTTS / Web Speech).
 */
export const VoiceCallSection: React.FC<VoiceCallSectionProps> = ({ data }) => {
  const { ref, inView } = useSlideInView(0.18);

  const selectedField =
    data.liveFields.find((f) => f.plot_id === data.selectedPlotId) ?? data.liveFields[0];

  const [phone, setPhone] = useState('');
  const [farmerName, setFarmerName] = useState('');
  const [lang, setLang] = useState<SupportedLanguage>('ta');
  const [disasterType, setDisasterType] = useState(DISASTER_TYPES[0].id);
  const [autoCall, setAutoCall] = useState(true);

  const [savedContacts, setSavedContacts] = useState<Record<string, VoiceContact>>({});
  const [twilioConfigured, setTwilioConfigured] = useState(false);
  const [callHistory, setCallHistory] = useState<VoiceCallLogItem[]>([]);

  const [saving, setSaving] = useState(false);
  const [saveMsg, setSaveMsg] = useState<string | null>(null);
  const [calling, setCalling] = useState(false);
  const [callResult, setCallResult] = useState<VoiceCallResult | null>(null);
  const [callError, setCallError] = useState<string | null>(null);

  const [playing, setPlaying] = useState(false);
  const [audioNote, setAudioNote] = useState<string | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  const loadContacts = async () => {
    try {
      const res = await api.getVoiceContacts();
      setSavedContacts(res.contacts ?? {});
      setTwilioConfigured(Boolean(res.twilio_configured));
      setCallHistory(res.history ?? []);
    } catch {
      // Backend offline — keep form usable locally
    }
  };

  useEffect(() => {
    void loadContacts();
  }, [data.backendReachable]);

  // Populate saved contact whenever selected field changes
  useEffect(() => {
    const existing = savedContacts[selectedField.plot_id];
    if (existing) {
      setPhone(existing.phone_number);
      setFarmerName(existing.farmer_name);
      const short = (existing.language_code.split('-')[0] || 'en') as SupportedLanguage;
      if (['en', 'ta', 'te', 'hi'].includes(short)) setLang(short);
      setAutoCall(existing.auto_call_on_disaster);
    } else {
      setFarmerName(selectedField.farmer_name);
      const short = (selectedField.language_code.split('-')[0] || 'en') as SupportedLanguage;
      if (['en', 'ta', 'te', 'hi'].includes(short)) setLang(short);
    }
  }, [selectedField.plot_id, savedContacts, selectedField.farmer_name, selectedField.language_code]);

  const stopAudio = () => {
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
    }
    if ('speechSynthesis' in window) window.speechSynthesis.cancel();
    setPlaying(false);
  };

  const previewAiVoice = () => {
    setAudioNote(null);
    if (playing) {
      stopAudio();
      return;
    }
    const copy = FARMER_TRANSLATIONS[lang];
    const spokenText = copy.explainAlert;

    if (copy.audioPrefix) {
      const clip = `${copy.audioPrefix}_cloudburst.mp3`;
      const audio = new Audio(`/audio/${clip}`);
      audioRef.current = audio;
      setPlaying(true);
      setAudioNote(`Playing ${copy.langName} AI disaster warning`);
      audio.onended = () => setPlaying(false);
      audio.onerror = () => {
        setPlaying(false);
        if (data.backendReachable) {
          const tts = new Audio(api.getTtsUrl(spokenText, lang));
          audioRef.current = tts;
          setPlaying(true);
          tts.onended = () => setPlaying(false);
          tts.onerror = () => {
            setPlaying(false);
            setAudioNote('Could not play voice preview in this browser.');
          };
          void tts.play().catch(() => setPlaying(false));
        } else {
          setAudioNote('Voice clip unavailable while offline.');
        }
      };
      void audio.play().catch(() => {
        setPlaying(false);
        setAudioNote('Click again to allow browser audio.');
      });
    } else if ('speechSynthesis' in window) {
      const utter = new SpeechSynthesisUtterance(spokenText);
      utter.lang = copy.speechLang;
      utter.onend = () => setPlaying(false);
      utter.onerror = () => setPlaying(false);
      setPlaying(true);
      setAudioNote('Speaking English AI disaster warning');
      window.speechSynthesis.speak(utter);
    } else {
      setAudioNote('Speech preview not supported in this browser.');
    }
  };

  useEffect(() => () => stopAudio(), [lang]);

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setSaveMsg(null);
    setCallError(null);
    const bcp47 = LANG_OPTIONS.find((l) => l.code === lang)?.bcp47 ?? 'en-IN';
    try {
      const res = await api.saveVoiceContact({
        plot_id: selectedField.plot_id,
        farmer_name: farmerName || selectedField.farmer_name,
        phone_number: phone,
        language_code: bcp47,
        auto_call_on_disaster: autoCall,
      });
      setSavedContacts((prev) => ({ ...prev, [res.contact.plot_id]: res.contact }));
      setSaveMsg(`Saved ${res.contact.phone_number} for ${selectedField.field_label} (${bcp47}).`);
    } catch (err: unknown) {
      const e2 = err as { message?: string };
      setCallError(e2.message ?? 'Could not save contact. Check backend connection and phone format.');
    } finally {
      setSaving(false);
    }
  };

  const handleTriggerCall = async () => {
    setCalling(true);
    setCallResult(null);
    setCallError(null);
    const targetPhone = phone.trim() || savedContacts[selectedField.plot_id]?.phone_number || '';
    if (!targetPhone) {
      setCallError('Enter and save a mobile number first.');
      setCalling(false);
      return;
    }
    const bcp47 = LANG_OPTIONS.find((l) => l.code === lang)?.bcp47 ?? 'en-IN';
    try {
      const res = await api.triggerVoiceCall({
        plot_id: selectedField.plot_id,
        phone_number: targetPhone,
        language_code: bcp47,
        disaster_type: disasterType,
      });
      setCallResult(res);
      await loadContacts();
    } catch (err: unknown) {
      const e2 = err as { message?: string };
      setCallError(e2.message ?? 'Voice call dispatch failed.');
    } finally {
      setCalling(false);
    }
  };

  return (
    <section
      id="act-voice"
      ref={ref}
      data-in={inView}
      className="relative z-10 flex min-h-[100svh] flex-col justify-center px-6 py-24 sm:px-10 lg:px-16"
    >
      <div className="mx-auto w-full max-w-[1380px]">
        {/* Header */}
        <div className="flex flex-col justify-between gap-5 lg:flex-row lg:items-end">
          <div className="slide-item" data-dir="left" style={{ '--delay': '30ms' } as React.CSSProperties}>
            <p className="eyebrow text-[#e7c778]">07 · AI Disaster Voice Call</p>
            <h2 className="display-headline mt-2 text-[clamp(2.4rem,4.9vw,4.7rem)] text-[#f4efe6] [text-shadow:0_4px_24px_rgba(0,0,0,0.48)]">
              Call the farmer before loss strikes.
            </h2>
          </div>

          <div
            className="slide-item widget-glass inline-flex items-center gap-2.5 px-4 py-2.5 text-xs"
            data-dir="right"
            style={{ '--delay': '120ms' } as React.CSSProperties}
          >
            <Radio
              size={14}
              className={twilioConfigured ? 'text-[#56b576]' : 'text-[#e7c778]'}
            />
            <span className={twilioConfigured ? 'text-[#7fd49a]' : 'text-[#e7c778]'}>
              {twilioConfigured
                ? 'Twilio Live Calling Ready'
                : 'Simulation Mode (Add Twilio keys for live PSTN call)'}
            </span>
          </div>
        </div>

        <div className="mt-9 grid gap-5 lg:grid-cols-12">
          {/* Save Phone Number Form */}
          <form
            onSubmit={(e) => void handleSave(e)}
            className="slide-item widget-glass space-y-5 p-7 sm:p-8 lg:col-span-7"
            data-dir="scale"
            style={{ '--delay': '180ms' } as React.CSSProperties}
          >
            <div className="flex items-center justify-between border-b border-[#f4efe6]/14 pb-4">
              <div className="flex items-center gap-2.5">
                <PhoneCall size={18} className="ring-idle text-[#e7c778]" />
                <span className="font-serif-editorial text-2xl text-[#f4efe6]">
                  Farmer Emergency Contact
                </span>
              </div>
              <span className="font-mono-tech text-[11px] text-[#e7c778]">
                {selectedField.field_label}
              </span>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block">
                <span className="eyebrow text-[10px] text-[#d2d6c8]">Field</span>
                <select
                  value={selectedField.plot_id}
                  onChange={(e) => data.setSelectedPlotId(e.target.value)}
                  className="mt-1.5 w-full border border-[#f4efe6]/22 bg-[#0e1410]/80 px-3.5 py-2.5 text-sm text-[#f4efe6]"
                >
                  {data.liveFields.map((f) => (
                    <option key={f.plot_id} value={f.plot_id} className="bg-[#0e1410]">
                      {f.field_label} · {f.district} ({f.is_simulated ? 'SIM' : 'REAL'})
                    </option>
                  ))}
                </select>
              </label>

              <label className="block">
                <span className="eyebrow text-[10px] text-[#d2d6c8]">Farmer Name</span>
                <input
                  type="text"
                  value={farmerName}
                  onChange={(e) => setFarmerName(e.target.value)}
                  placeholder="e.g. Murugan K."
                  className="mt-1.5 w-full border border-[#f4efe6]/22 bg-[#0e1410]/80 px-3.5 py-2.5 text-sm text-[#f4efe6] placeholder:text-[#f4efe6]/35"
                />
              </label>
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <label className="block">
                <span className="eyebrow text-[10px] text-[#d2d6c8]">Mobile Number</span>
                <input
                  type="tel"
                  required
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="+91 98765 43210"
                  className="font-mono-tech mt-1.5 w-full border border-[#f4efe6]/22 bg-[#0e1410]/80 px-3.5 py-2.5 text-sm text-[#f4efe6] placeholder:text-[#f4efe6]/35"
                />
              </label>

              <label className="block">
                <span className="eyebrow text-[10px] text-[#d2d6c8]">AI Voice Language</span>
                <select
                  value={lang}
                  onChange={(e) => setLang(e.target.value as SupportedLanguage)}
                  className="mt-1.5 w-full border border-[#f4efe6]/22 bg-[#0e1410]/80 px-3.5 py-2.5 text-sm text-[#f4efe6]"
                >
                  {LANG_OPTIONS.map((opt) => (
                    <option key={opt.code} value={opt.code} className="bg-[#0e1410]">
                      {opt.label}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-4 border-t border-[#f4efe6]/12 pt-4">
              <label className="inline-flex cursor-pointer items-center gap-2.5 text-xs text-[#e8e3d9]">
                <input
                  type="checkbox"
                  checked={autoCall}
                  onChange={(e) => setAutoCall(e.target.checked)}
                  className="h-4 w-4 accent-[#c89b3c]"
                />
                Auto-call this number when a disaster threshold is crossed
              </label>

              <button
                type="submit"
                disabled={saving}
                className="eyebrow inline-flex items-center gap-2 bg-[#c89b3c] px-5 py-2.5 text-[10px] text-[#0e1410] transition-colors hover:bg-[#e7c778] disabled:opacity-60"
              >
                <Save size={13} />
                {saving ? 'Saving…' : 'Save Mobile Number'}
              </button>
            </div>

            {saveMsg && (
              <div className="flex items-center gap-2 text-xs text-[#7fd49a]">
                <CheckCircle2 size={14} />
                <span>{saveMsg}</span>
              </div>
            )}
            {callError && (
              <div className="flex items-center gap-2 text-xs text-[#e5a86b]">
                <AlertTriangle size={14} />
                <span>{callError}</span>
              </div>
            )}
          </form>

          {/* Trigger AI Voice Call + Preview Card */}
          <div
            className="slide-item widget-glass flex flex-col justify-between p-7 sm:p-8 lg:col-span-5"
            data-dir="pop-tilt"
            style={{ '--delay': '280ms' } as React.CSSProperties}
          >
            <div>
              <p className="eyebrow text-[10px] text-[#e5a86b]">Disaster Alert Dispatch</p>
              <h3 className="mt-2 font-serif-editorial text-3xl text-[#f4efe6]">
                Test AI Voice Warning
              </h3>
              <p className="mt-2 text-xs leading-relaxed text-[#e2e0d6]">
                Choose a disaster scenario to preview the spoken warning or trigger a call to the saved number.
              </p>

              <div className="mt-5 flex flex-wrap gap-2">
                {DISASTER_TYPES.map((dt) => (
                  <button
                    key={dt.id}
                    type="button"
                    onClick={() => setDisasterType(dt.id)}
                    className={`border px-3 py-1.5 text-[11px] transition-colors ${
                      disasterType === dt.id
                        ? 'border-[#e5a86b] bg-[#e5a86b]/20 text-[#f4efe6]'
                        : 'border-[#f4efe6]/18 text-[#d2d6c8] hover:border-[#f4efe6]/45'
                    }`}
                  >
                    {dt.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="mt-6 space-y-3">
              <div className="grid gap-2.5 sm:grid-cols-2">
                <button
                  type="button"
                  onClick={previewAiVoice}
                  className="eyebrow inline-flex items-center justify-center gap-2 border border-[#f4efe6]/28 bg-[#0e1410]/60 px-4 py-3 text-[10px] text-[#f4efe6] transition-colors hover:border-[#e7c778]"
                >
                  {playing ? <Square size={13} /> : <Volume2 size={14} />}
                  {playing ? 'Stop Voice' : 'Preview AI Voice'}
                </button>

                <button
                  type="button"
                  onClick={() => void handleTriggerCall()}
                  disabled={calling}
                  className="eyebrow inline-flex items-center justify-center gap-2 bg-[#316e48] px-4 py-3 text-[10px] text-[#f4efe6] transition-colors hover:bg-[#3f8b5b] disabled:opacity-60"
                >
                  <PhoneCall size={14} />
                  {calling ? 'Calling…' : 'Send Alert Call'}
                </button>
              </div>

              {audioNote && <p className="text-[11px] text-[#e7d6ae]">{audioNote}</p>}

              {callResult && (
                <div className="border-l-2 border-[#c89b3c] bg-[#0e1410]/75 px-4 py-3 text-xs">
                  <p className="font-mono-tech text-[10px] text-[#e7c778]">
                    {callResult.status} · {callResult.mode}
                  </p>
                  <p className="mt-1 text-[#e8e3d9]">
                    {callResult.call_sid
                      ? `Live call queued to ${callResult.to_phone} (SID: ${callResult.call_sid}).`
                      : callResult.message ??
                        callResult.sanitized_message ??
                        `Simulated AI voice script generated for ${callResult.to_phone}.`}
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Saved Numbers & Recent Dispatch Log */}
        <div
          className="slide-item widget-glass mt-4 grid gap-4 px-6 py-4 lg:grid-cols-2"
          style={{ '--delay': '400ms' } as React.CSSProperties}
        >
          <div>
            <span className="eyebrow text-[10px] text-[#d2d6c8]">Saved Farmer Numbers</span>
            {Object.values(savedContacts).length > 0 ? (
              <div className="mt-2 flex flex-wrap gap-2">
                {Object.values(savedContacts).map((c) => (
                  <span
                    key={c.plot_id}
                    className="font-mono-tech border border-[#f4efe6]/18 bg-[#0e1410]/65 px-3 py-1 text-[11px] text-[#f4efe6]"
                  >
                    {c.plot_id}: {c.phone_number} ({c.language_code})
                  </span>
                ))}
              </div>
            ) : (
              <p className="mt-1.5 text-xs text-[#d2d6c8]">
                No numbers saved yet. Enter a mobile number above and click Save.
              </p>
            )}
          </div>

          <div>
            <span className="eyebrow text-[10px] text-[#d2d6c8]">Recent Voice Alerts</span>
            {callHistory.length > 0 ? (
              <div className="mt-2 space-y-1 font-mono-tech text-[11px] text-[#e8e3d9]">
                {callHistory.slice(0, 2).map((h, i) => (
                  <div key={`${h.timestamp}-${i}`} className="flex justify-between gap-2">
                    <span>
                      {h.plot_id} → {h.phone_number} ({h.language_code})
                    </span>
                    <span className="text-[#e7c778]">{h.status}</span>
                  </div>
                ))}
              </div>
            ) : (
              <p className="mt-1.5 text-xs text-[#d2d6c8]">
                No voice alerts dispatched in this session yet.
              </p>
            )}
          </div>
        </div>
      </div>
    </section>
  );
};
