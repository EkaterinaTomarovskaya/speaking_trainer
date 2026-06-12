'use client';
import React, { useState, useEffect } from 'react';
import { ThemeColors } from '../theme/colors';
import { ScreenHeader } from './ScreenHeader';

interface InterviewActiveProps {
  colors: ThemeColors;
  onFinish: () => void;
  onPrepare: () => void;
}

const TOTAL_TIME = 20;

function formatTime(seconds: number): string {
  return `00:${String(Math.max(0, seconds)).padStart(2, '0')}`;
}

export const InterviewActive: React.FC<InterviewActiveProps> = ({
  colors,
  onFinish,
  onPrepare,
}) => {
  const [timeLeft, setTimeLeft] = useState(TOTAL_TIME);
  const [displayWidth, setDisplayWidth] = useState('0%');

  useEffect(() => {
    if (timeLeft <= 0) {
      onPrepare();
      return;
    }
    const id = setInterval(() => {
      setTimeLeft((prev) => {
        const next = prev - 1;
        setDisplayWidth(`${((TOTAL_TIME - next) / TOTAL_TIME) * 100}%`);
        return next;
      });
    }, 1000);
    return () => clearInterval(id);
  }, [timeLeft, onPrepare]);

  return (
    <div className="w-full min-h-screen flex flex-col">
      <ScreenHeader subtitle="Задание началось" subtitleColor={colors.activeText} />

      {/* Подложка*/}
      <div
        className="rounded-[24px] p-10 flex-1 flex flex-col items-center justify-start"
        style={{ 
          backgroundColor: '#f1f8ff', 
          boxShadow: '0 10px 30px rgba(0,0,0,0.04)' 
        }}
      >
        {/* Внутренняя карточка задания */}
        <div 
          className="rounded-[24px] w-full mx-auto flex flex-col"          
          style={{ 
            backgroundColor: colors.cardBg,
            boxShadow: '0 4px 20px rgba(0,0,0,0.08)',
            maxWidth: '1100px',
            padding: '30px 30px 30px 30px', 
            transform: 'translateY(30px)',
            fontFamily: "'Roboto', system-ui, sans-serif",
            boxSizing: 'border-box'
          }}
        >
          {/* задание */}
          <div style={{ display: 'flex', gap: '20px', marginBottom: '60px', alignItems: 'flex-start' }}>
            <div 
              style={{ 
                width: '32px', 
                height: '32px', 
                borderRadius: '50%', 
                color: '#fff', 
                display: 'flex', 
                alignItems: 'center', 
                justifyContent: 'center', 
                fontSize: '16px', 
                fontWeight: 700, 
                flexShrink: 0,
                backgroundColor: colors.activeText,
                lineHeight: 1
              }}
            >
              3
            </div>
            <p style={{
              margin: 0, 
              fontSize: '24px', 
              lineHeight: '1.5', 
              color: '#334155', 
              flex: 1 }}>
              Task 3. You are going to give an interview. You have to answer five questions.
              Give full answers to the questions (2–3 sentences). Remember that you have 40
              seconds to answer each question.
            </p>
          </div>

          {/* Панель управления */}
          <div style={{ 
            display: 'flex', 
            alignItems: 'center', 
            gap: '16px', 
            width: '100%' }}>
            
            {/* Обертка прогресс-бара */}
            <div 
              style={{
                flex: 1,
                display: 'flex',
                alignItems: 'center',
                backgroundColor: '#2C3E50',
                borderRadius: '10px',
                overflow: 'hidden',
                borderTop: '4px solid #1a2b3c',
                borderBottom: '4px solid #1a2b3c',
                borderLeft: '1px solid #1a2b3c',
                borderRight: '1px solid #1a2b3c',
                height: '46px', 
                boxSizing: 'border-box',
              }}
            >
              <div 
                style={{
                  color: '#fff',
                  padding: '0 20px',
                  display: 'flex',
                  alignItems: 'center',
                  gap: '10px',
                  flexShrink: 0,
                  borderRight: '1px solid rgba(255, 255, 255, 0.15)',
                  height: '100%',
                }}
              >
                <img src="/asserts/Microfon.png" alt="микрофон" 
                  style={{ 
                    width: '18px', 
                    height: '18px', 
                    objectFit: 'contain', 
                    filter: 'brightness(0) invert(1)' 
                  }} 
                />
                <span style={{ 
                  fontSize: '14px', 
                  fontWeight: 600, 
                  color: '#fff', 
                  whiteSpace: 'nowrap' 
                  }}>
                  Preparation
                </span>
              </div>

              {/* Фон ползунка */}
              <div style={{ 
                flex: 1, 
                height: '100%', 
                backgroundColor: '#D8E6F5', 
                position: 'relative', 
                overflow: 'hidden' 
                }}>

                {/* Заполнение ползунка */}
                <div style={{ 
                  height: '100%', 
                  backgroundColor: '#467AB6', 
                  width: displayWidth 
                  }} />
              </div>

              {/* таймер */}
              <div 
                style={{
                  padding: '0 20px',
                  fontWeight: 700,
                  color: '#fff',
                  fontSize: '16px',
                  fontFamily: "'Roboto', monospace",
                  minWidth: '64px',
                  textAlign: 'right',
                  flexShrink: 0,
                  borderLeft: '1px solid rgba(255, 255, 255, 0.15)',
                  height: '100%',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'flex-end',
                }}
              >
                {formatTime(timeLeft)}
              </div>
            </div>

            <button
              onClick={onPrepare}
              style={{
                padding: '0 28px', 
                height: '46px',     
                color: '#fff',
                border: 'none',
                borderRadius: '10px',
                fontWeight: 600,
                cursor: 'pointer',
                fontSize: '15px',
                whiteSpace: 'nowrap',
                flexShrink: 0,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                backgroundColor: colors.activeText,
              }}
            >
              Завершить
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};