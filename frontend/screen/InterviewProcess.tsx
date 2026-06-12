'use client';
import React, { useState, useEffect } from 'react';
import { ThemeColors } from '../theme/colors';
import { CountdownCircle } from '../components/CountdownCircle';
import { ScreenHeader } from './ScreenHeader';

interface InterviewProcessProps {
  colors: ThemeColors;
  topicTitle: string;
  onFinish?: () => void;
}

const COUNTDOWN_SECONDS = 5;

export const InterviewProcess: React.FC<InterviewProcessProps> = ({
  colors,
  topicTitle,
  onFinish,
}) => {
  const [seconds, setSeconds] = useState(COUNTDOWN_SECONDS);

  useEffect(() => {
    if (seconds <= 0) { onFinish?.(); return; }
    const id = setTimeout(() => setSeconds((prev) => prev - 1), 1000);
    return () => clearTimeout(id);
  }, [seconds, onFinish]);

  return (
    <div className="w-full min-h-screen flex flex-col">
      <ScreenHeader subtitle="Начало тестирования" subtitleColor={colors.activeText} />

      <div
        className="rounded-[24px] p-10 flex-1 flex flex-col items-center justify-start"
        style={{ 
          backgroundColor: '#f1f8ff', 
          boxShadow: '0 10px 30px rgba(0,0,0,0.04)' 
        }}
      >
        <div 
          className="rounded-[24px] px-6 py-[40px] shadow-[0_4px_20px_rgba(0,0,0,0.08)] max-w-[1100px] w-full mx-auto flex flex-col items-center justify-center"          
          style={{ 
            backgroundColor: colors.cardBg,
            transform: 'translateY(30px)'
          }}
        >
          <div className="flex flex-col items-center text-center">
            <h2 className="text-[24px] text-[#2D3E50] font-semibold m-0 mb-[30px]">
              Be ready for the test
            </h2>
            <div className="flex justify-center items-center">
              <CountdownCircle
                seconds={seconds}
                totalSeconds={COUNTDOWN_SECONDS}
                colors={colors}
              />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};