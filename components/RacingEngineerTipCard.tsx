'use client';

import { useState } from 'react';
import { RACING_ENGINEER_TIPS } from '@/constants/tips';

export default function RacingEngineerTipCard() {
  const [tip, setTip] = useState<string>(() => {
    const randomIndex = Math.floor(Math.random() * RACING_ENGINEER_TIPS.length);
    return RACING_ENGINEER_TIPS[randomIndex];
  });

  const handleRandomTipChange = () => {
    const newIndex = Math.floor(Math.random() * RACING_ENGINEER_TIPS.length);
    setTip(RACING_ENGINEER_TIPS[newIndex]);
  };

  return (
    <div className="bg-zinc-900 border border-zinc-800 p-6 rounded-2xl space-y-3 shadow-xl">
      <div className="flex justify-between items-center">
        <h3 className="text-sm font-semibold text-zinc-300">💡 레이싱 엔지니어 팁</h3>
        <button 
          onClick={handleRandomTipChange}
          className="text-xs text-orange-400 hover:text-orange-300 transition"
        >
          🔄 다른 팁 보기
        </button>
      </div>
      <p className="text-xs bg-zinc-950 p-4 rounded-xl border border-zinc-800 text-zinc-400 leading-relaxed min-h-[60px] flex items-center">
        &quot;{tip}&quot;
      </p>
    </div>
  );
}