'use client';

import React, { useState, useEffect, useRef } from 'react';
import { ThemeColors } from '../theme/colors';
import { ScreenHeader, whiteSheetStyle } from './ScreenHeader';
import { ApiService, QuestionSetDetail } from '../api/api';
import styles from './InterviewPrepare.module.css';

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
    <div className={styles.wrapper}>
      <ScreenHeader subtitle="Задание началось" />

      <div style={whiteSheetStyle}>
        <div className={styles.taskCard}>
          <div className={styles.taskContent}>
            <div
              className={styles.badge}
              style={{ backgroundColor: colors.activeText }}
            >
              3
            </div>

            <p className={styles.taskText}>{TASK_TEXT}</p>
          </div>

          {audioUrl ? (
          <audio
            ref={audioRef}
            src={audioUrl}
            preload="auto"
            style={{ display: 'none' }}
          />
        ) : null}

          {error && (
            <p className={styles.taskText} style={{ color: '#dc2626' }}>
              {error}
            </p>
          )}

          <div className={styles.controlsRow}>
            <div className={styles.progressBarWrapper}>
              <div className={styles.statusLabel}>
                <img
                  src="/asserts/Microfon.png"
                  alt="микрофон"
                  className={styles.micIcon}
                />
                <span className={styles.preparationText}>Preparation</span>
              </div>

              <div className={styles.barBackground}>
                <div className={styles.barFill} style={{ width: '0%' }} />
              </div>

              <div className={styles.timer}>{formatTime(timeLeft)}</div>
            </div>

            <button disabled className={styles.finishBtn}>
              Завершить
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};