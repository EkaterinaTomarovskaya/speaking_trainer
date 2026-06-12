'use client';
import React, { useState, useEffect } from 'react';
import { ThemeColors } from '../theme/colors';
import { CountdownCircle } from '../components/CountdownCircle';
import { ScreenHeader } from './ScreenHeader';

interface InterviewStartTestProps {
  colors: ThemeColors;
  topicTitle: string;
  onFinish?: () => void;
}

const COUNTDOWN_SECONDS = 5;

export const InterviewStartTest: React.FC<InterviewStartTestProps> = ({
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

      {/* подложка */}
      <div
        className="rounded-[24px] p-10 flex-1 flex flex-col items-center justify-start"
        style={{ 
          backgroundColor: '#f1f8ff', 
          boxShadow: '0 10px 30px rgba(0,0,0,0.04)' 
        }}
      >
        {/* Внутренняя карточка */}
        <div 
          className="rounded-[24px] px-6 py-[40px] shadow-[0_4px_20px_rgba(0,0,0,0.08)] max-w-[1100px] w-full mx-auto flex flex-col items-center justify-center"          
          style={{ 
            backgroundColor: colors.cardBg,
            transform: 'translateY(30px)'
          }}
        >
          <div className="flex flex-col items-center text-center">
            
            {/* Заголовок */}
            <h2 
              className="text-[24px] font-semibold m-0 mb-[30px]"
              style={{ color: '#2D3E50', fontFamily: "'Roboto', system-ui, sans-serif" }}
            >
              Be ready to answer
            </h2>
            
            {/* для таймера */}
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