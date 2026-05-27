'use client';
import React, { useState, useEffect } from 'react';
import { ThemeColors } from '../theme/colors';
import { ScreenHeader, whiteSheetStyle } from './ScreenHeader';
import styles from './InterviewActive.module.css';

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
    <div className={styles.wrapper}>
      <ScreenHeader subtitle="Задание началось" />

      <div style={whiteSheetStyle}>
        <div className={styles.taskCard}>
          <div className={styles.taskContent}>
            <div className={styles.badge} style={{ backgroundColor: colors.activeText }}>3</div>
            <p className={styles.taskText}>
              Task 3. You are going to give an interview. You have to answer five questions.
              Give full answers to the questions (2–3 sentences). Remember that you have 40
              seconds to answer each question.
            </p>
          </div>

          <div className={styles.controlsRow}>
            <div className={styles.progressBarWrapper}>
              <div className={styles.statusLabel}>
                <img src="/asserts/Microfon.png" alt="микрофон" className={styles.micIcon} />
                <span className={styles.preparationText}>Preparation</span>
              </div>
              <div className={styles.barBackground}>
                {/* Динамическую ширину в виде инлайна */}
                <div className={styles.barFill} style={{ width: displayWidth }} />
              </div>
              <div className={styles.timer}>{formatTime(timeLeft)}</div>
            </div>

            <button
              onClick={onPrepare}
              className={styles.finishBtn}
              style={{ backgroundColor: colors.activeText }}
            >
              Завершить
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};