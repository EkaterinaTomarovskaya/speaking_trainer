'use client';

import React, { useState, useEffect, useRef } from 'react';
import { ThemeColors } from '../theme/colors';
import { ScreenHeader } from './ScreenHeader';
import { ApiService, QuestionSetDetail } from '../api/api';

interface InterviewPrepareProps {
  colors: ThemeColors;
  topicTitle: string;
  onFinish: () => void;
}

const TOTAL_TIME = 40;
const AUDIO_STOP_SECONDS = 22;

const TASK_TEXT =
  'Task 3. Interviewer';

function formatTime(seconds: number): string {
  return `00:${String(Math.max(0, seconds)).padStart(2, '0')}`;
}

export const InterviewPrepare: React.FC<InterviewPrepareProps> = ({
  colors,
  topicTitle,
  onFinish,
}) => {
  const audioRef = useRef<HTMLAudioElement | null>(null);

  const [timeLeft, setTimeLeft] = useState(TOTAL_TIME);
  const [questionSet, setQuestionSet] = useState<QuestionSetDetail | null>(null);
  const [audioUrl, setAudioUrl] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    async function loadAudio() {
      try {
        const sets = await ApiService.getQuestionSets();

        const selectedSet =
          sets.find((set) => set.topic === topicTitle) ||
          sets.find((set) => set.topic.toLowerCase() === topicTitle.toLowerCase()) ||
          sets[0];

        if (!selectedSet) {
          throw new Error('Аудио для интервью не найдено');
        }

        const detail = await ApiService.getQuestionSetDetail(selectedSet.id);

        if (!detail) {
          throw new Error('Данные интервью не найдены');
        }

        setQuestionSet(detail);
        setAudioUrl(ApiService.getAudioUrlFromPath(detail.audio_url));
      } catch (err: any) {
        setError(err.message || 'Не удалось загрузить аудио');
      }
    }

    loadAudio();
  }, [topicTitle]);

  useEffect(() => {
    if (!audioUrl) return;
    if (!audioRef.current) return;

    audioRef.current.currentTime = 0;

    audioRef.current.play().catch((err) => {
      console.log('Autoplay заблокирован браузером, нажмите Play вручную:', err);
    });
  }, [audioUrl]);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio) return;

    const handleTimeUpdate = () => {
      if (audio.currentTime >= AUDIO_STOP_SECONDS) {
        audio.pause();
        audio.currentTime = AUDIO_STOP_SECONDS;
      }
    };

    audio.addEventListener('timeupdate', handleTimeUpdate);

    return () => {
      audio.removeEventListener('timeupdate', handleTimeUpdate);
    };
  }, [audioUrl]);

  useEffect(() => {
    if (timeLeft <= 0) {
      audioRef.current?.pause();
      onFinish();
      return;
    }

    const id = setInterval(() => {
      setTimeLeft((prev) => prev - 1);
    }, 1000);

    return () => clearInterval(id);
  }, [timeLeft, onFinish]);

  return (
    <div className="w-full min-h-screen flex flex-col">
      <ScreenHeader subtitle="Задание началось" subtitleColor={colors.activeText} />

      {/* Подложка */}
      <div
        className="rounded-[24px] p-10 flex-1 flex flex-col items-center justify-start bg-[#f1f8ff]"
        style={{ 
          boxShadow: '0 10px 30px rgba(0,0,0,0.04)' 
        }}
      >
        {/* Внутренняя карточка задания */}
        <div 
          className="rounded-[24px] w-full mx-auto flex flex-col max-w-[1100px] box-border"          
          style={{ 
            backgroundColor: colors.cardBg,
            boxShadow: '0 4px 20px rgba(0,0,0,0.08)',
            padding: '30px 30px 30px 30px', 
            transform: 'translateY(30px)',
            fontFamily: "'Roboto', system-ui, sans-serif"
          }}
        >
          {/* задание */}
          <div style={{ 
            display: 'flex', 
            gap: '20px', 
            marginBottom: '60px', 
            alignItems: 'flex-start' 
            }}>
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
            
            <div style={{ flex: 1 }}>
              <p style={{ margin: 0, 
                fontSize: '24px', 
                lineHeight: '1.5', 
                color: '#334155' 
                }}>
                {TASK_TEXT}
              </p>
              
              {error && (
                <p style={{ 
                margin: '12px 0 0 0', 
                fontSize: '20px', 
                color: '#dc2626' 
                }}>
                  {error}
                </p>
              )}
            </div>
          </div>

          {audioUrl ? (
            <audio
              ref={audioRef}
              src={audioUrl}
              preload="auto"
              style={{ display: 'none' }}
            />
          ) : null}

          {/* Панель управления */}
          <div style={{ 
            display: 'flex', 
            alignItems: 'center', 
            gap: '16px', 
            width: '100%' 
            }}>
            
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
                <img 
                  src="/asserts/Microfon.png" 
                  alt="микрофон" 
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

              {/* Фон шкалы */}
              <div style={{ 
                flex: 1, 
                height: '100%', 
                backgroundColor: '#D8E6F5', 
                position: 'relative', 
                overflow: 'hidden' 
                }}>
                <div style={{ 
                  height: '100%', 
                  backgroundColor: '#467AB6', 
                  width: '0%' 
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

            {/* Кнопка Завершить */}
            <button
              disabled
              style={{
                padding: '0 28px', 
                height: '46px',     
                color: '#fff',
                border: 'none',
                borderRadius: '10px',
                fontWeight: 600,
                fontSize: '15px',
                whiteSpace: 'nowrap',
                flexShrink: 0,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                backgroundColor: '#929EAC',
                cursor: 'not-allowed',
                opacity: 0.8,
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