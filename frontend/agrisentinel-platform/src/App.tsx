import React from 'react';
import { CinematicVideoStage } from './components/CinematicVideoStage';
import { SiteNav } from './components/SiteNav';
import { StoryActs } from './sections/StoryActs';
import { FarmerFieldSection } from './sections/FarmerFieldSection';
import { RiskSection } from './sections/RiskSection';
import { VoiceCallSection } from './sections/VoiceCallSection';
import { TrustInsuranceFinale } from './sections/TrustInsuranceFinale';
import { useAgriData } from './hooks/useAgriData';

export function App() {
  const data = useAgriData();

  return (
    <div className="relative min-h-screen w-full bg-[#0e1410] text-[#f4efe6]">
      {/* Persistent brighter shared video stage spanning the ENTIRE storytelling journey */}
      <CinematicVideoStage />

      <SiteNav
        mode={data.mode}
        onModeChange={data.setMode}
        anyLiveConnected={data.anyLiveConnected}
        backendReachable={data.backendReachable}
      />

      <main className="relative z-10">
        <StoryActs />
        <FarmerFieldSection data={data} />
        <RiskSection data={data} />
        <VoiceCallSection data={data} />
        <TrustInsuranceFinale data={data} />
      </main>
    </div>
  );
}

export default App;
