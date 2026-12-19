import React from 'react';
import { ArrowDown } from 'lucide-react';
import { useSlideInView } from '../hooks/useSlideInView';
import { smoothScrollToId } from '../utils/smoothScroll';

const PROBLEM_ITEMS = [
  {
    num: '01',
    metric: '15 km',
    title: 'Distance Gap',
    line: 'Weather stations sit far from the actual farm.',
  },
  {
    num: '02',
    metric: 'Sub-surface',
    title: 'Silent Drought',
    line: 'Soil dries out days before leaves show damage.',
  },
  {
    num: '03',
    metric: '1 Acre',
    title: 'Local Storms',
    line: 'A cloudburst floods one plot while nearby stays dry.',
  },
  {
    num: '04',
    metric: 'Weeks',
    title: 'Slow Checks',
    line: 'Without field proof, insurance claims stall.',
  },
];

const HOW_STEPS = [
  {
    step: '01',
    title: 'Measure',
    line: 'Sensors record soil moisture and rain at the crop.',
    tag: 'Live hardware',
  },
  {
    step: '02',
    title: 'Send',
    line: 'Devices send packets over Wi-Fi; buffers offline.',
    tag: 'Implemented',
  },
  {
    step: '03',
    title: 'Validate',
    line: 'Checks limits, clock freshness, and duplicates.',
    tag: 'Implemented',
  },
  {
    step: '04',
    title: 'Lock Proof',
    line: 'Signed readings chain into a tamper-evident log.',
    tag: 'Implemented',
  },
  {
    step: '05',
    title: 'Cross-Check',
    line: 'Pairs local readings with external weather API.',
    tag: 'When connected',
  },
  {
    step: '06',
    title: 'Support Claim',
    line: 'Logs a transparent claim intent for insurer review.',
    tag: 'Simulated',
  },
];

export const StoryActs: React.FC = () => {
  const intro = useSlideInView(0.15);
  const mission = useSlideInView(0.22);
  const problem = useSlideInView(0.2);
  const solution = useSlideInView(0.2);

  return (
    <div className="relative z-10">
      {/* =================================================================
          SLIDE 01 — INTRO
          ================================================================= */}
      <section
        id="act-intro"
        ref={intro.ref}
        data-in={intro.inView}
        className="relative flex min-h-[100svh] flex-col justify-end px-6 pb-16 pt-28 sm:px-10 lg:px-16 lg:pb-20"
      >
        <div className="mx-auto w-full max-w-[1380px]">
          <p
            className="slide-item eyebrow mb-4 text-[#e7c778]"
            style={{ '--delay': '40ms' } as React.CSSProperties}
          >
            AgriSentinel · Field Proof for Crop Insurance
          </p>
          <h1
            className="slide-item display-headline max-w-4xl text-[clamp(2.9rem,7.2vw,6.8rem)] text-[#f4efe6] [text-shadow:0_4px_26px_rgba(0,0,0,0.45)]"
            style={{ '--delay': '130ms' } as React.CSSProperties}
          >
            Every field has a story.
            <br />
            <em className="font-normal text-[#f4efe6]/95">Every rainfall deserves proof.</em>
          </h1>

          <div
            className="slide-item mt-8 flex flex-col justify-between gap-6 sm:flex-row sm:items-end"
            style={{ '--delay': '260ms' } as React.CSSProperties}
          >
            <p className="max-w-lg text-sm leading-relaxed text-[#f4efe6]/90 sm:text-base [text-shadow:0_2px_12px_rgba(0,0,0,0.5)]">
              Real soil and rain evidence from the field — so insurance judges what actually
              happened to your harvest.
            </p>
            <div className="flex items-center gap-6">
              <button
                type="button"
                onClick={() => smoothScrollToId('act-field')}
                className="eyebrow bg-[#c89b3c] px-5 py-3 text-[10px] text-[#0e1410] transition-colors hover:bg-[#e7c778]"
              >
                Open Field View
              </button>
              <a
                href="#act-mission"
                onClick={(e) => {
                  e.preventDefault();
                  smoothScrollToId('act-mission');
                }}
                className="eyebrow inline-flex items-center gap-2 text-[10px] text-[#e7d6ae] transition-colors hover:text-[#f4efe6]"
              >
                <span>Explore</span>
                <ArrowDown size={14} className="animate-bounce" />
              </a>
            </div>
          </div>
        </div>
      </section>

      {/* =================================================================
          SLIDE 02 — MISSION
          ================================================================= */}
      <section
        id="act-mission"
        ref={mission.ref}
        data-in={mission.inView}
        className="relative flex min-h-[100svh] items-center px-6 py-24 sm:px-10 lg:px-16"
      >
        <div className="mx-auto grid w-full max-w-[1380px] gap-12 lg:grid-cols-12 lg:items-center">
          <div className="lg:col-span-7">
            <p
              className="slide-item eyebrow text-[#e7c778]"
              data-dir="left"
              style={{ '--delay': '40ms' } as React.CSSProperties}
            >
              02 · Mission
            </p>
            <h2
              className="slide-item display-headline mt-4 text-[clamp(2.5rem,5.4vw,5.2rem)] text-[#f4efe6] [text-shadow:0_4px_24px_rgba(0,0,0,0.46)]"
              style={{ '--delay': '130ms' } as React.CSSProperties}
            >
              A season of work lives in the top six inches of soil.
            </h2>
          </div>

          <div
            className="slide-item lg:col-span-5"
            data-dir="right"
            style={{ '--delay': '260ms' } as React.CSSProperties}
          >
            <div className="widget-glass border-l-2 border-l-[#c89b3c] px-7 py-6">
              <p className="font-serif-editorial text-2xl leading-snug text-[#f4efe6]">
                Distant stations guess. Field sensors witness.
              </p>
              <p className="mt-3 text-sm leading-relaxed text-[#e8e3d9]/88">
                We place tamper-evident monitoring at the fence line so losses are proved directly
                where the crop grows.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* =================================================================
          SLIDE 03 — CHALLENGE (BASIS RISK)
          ================================================================= */}
      <section
        id="act-problem"
        ref={problem.ref}
        data-in={problem.inView}
        className="relative flex min-h-[100svh] flex-col justify-center px-6 py-24 sm:px-10 lg:px-16"
      >
        <div className="mx-auto w-full max-w-[1380px]">
          <div className="max-w-3xl">
            <p
              className="slide-item eyebrow text-[#e5a86b]"
              style={{ '--delay': '40ms' } as React.CSSProperties}
            >
              03 · The Challenge
            </p>
            <h2
              className="slide-item display-headline mt-4 text-[clamp(2.5rem,5.4vw,5rem)] text-[#f4efe6] [text-shadow:0_4px_24px_rgba(0,0,0,0.52)]"
              style={{ '--delay': '120ms' } as React.CSSProperties}
            >
              When the soil cracks, distance becomes injustice.
            </h2>
          </div>

          <div
            className="slide-rule mt-12 h-[1px] w-full bg-[#e5a86b]/60"
            style={{ '--delay': '200ms' } as React.CSSProperties}
          />

          <div className="mt-10 grid gap-5 sm:grid-cols-2 lg:grid-cols-4">
            {PROBLEM_ITEMS.map((item, idx) => (
              <div
                key={item.num}
                className="slide-item pop-tile widget-glass border-t-2 border-t-[#e5a86b] p-6"
                data-dir={idx % 2 === 0 ? 'scale' : 'pop-tilt'}
                style={{ '--delay': `${210 + idx * 90}ms` } as React.CSSProperties}
              >
                <span className="font-mono-tech text-[10px] text-[#e5a86b]">{item.num}</span>
                <p className="mt-3 font-serif-editorial text-4xl text-[#f4efe6]">{item.metric}</p>
                <h3 className="mt-2 text-sm font-medium text-[#e7d6ae]">{item.title}</h3>
                <p className="mt-2 text-xs leading-relaxed text-[#e8e3d9]/85">{item.line}</p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* =================================================================
          SLIDE 04 — HOW IT WORKS
          ================================================================= */}
      <section
        id="act-solution"
        ref={solution.ref}
        data-in={solution.inView}
        className="relative flex min-h-[100svh] flex-col justify-center px-6 py-24 sm:px-10 lg:px-16"
      >
        <div className="mx-auto w-full max-w-[1380px]">
          <div className="flex flex-col justify-between gap-4 lg:flex-row lg:items-end">
            <div>
              <p
                className="slide-item eyebrow text-[#e7c778]"
                style={{ '--delay': '40ms' } as React.CSSProperties}
              >
                04 · How It Works
              </p>
              <h2
                className="slide-item display-headline mt-3 text-[clamp(2.4rem,5vw,4.6rem)] text-[#f4efe6] [text-shadow:0_4px_24px_rgba(0,0,0,0.48)]"
                style={{ '--delay': '120ms' } as React.CSSProperties}
              >
                Six steps from soil to proof.
              </h2>
            </div>
            <p
              className="slide-item text-sm text-[#e8e3d9]/88"
              data-dir="right"
              style={{ '--delay': '200ms' } as React.CSSProperties}
            >
              Every reading is checked before it becomes evidence.
            </p>
          </div>

          <div className="mt-12 grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {HOW_STEPS.map((s, idx) => (
              <article
                key={s.step}
                className="slide-item pop-tile widget-glass p-7"
                data-dir={idx % 3 === 0 ? 'left' : idx % 3 === 1 ? 'drop' : 'right'}
                style={{ '--delay': `${180 + idx * 80}ms` } as React.CSSProperties}
              >
                <div className="flex items-center justify-between">
                  <span className="font-mono-tech text-xs text-[#c89b3c]">{s.step}</span>
                  <span className="eyebrow text-[9px] text-[#b9c8b4]">{s.tag}</span>
                </div>
                <h3 className="mt-5 font-serif-editorial text-3xl text-[#f4efe6]">{s.title}</h3>
                <p className="mt-2 text-sm leading-relaxed text-[#d9d5cb]/88">{s.line}</p>
              </article>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
};
