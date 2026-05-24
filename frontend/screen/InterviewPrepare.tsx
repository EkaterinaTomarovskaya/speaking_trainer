'use client';
import React, { useState, useEffect } from 'react';
import { ThemeColors } from '../theme/colors';
import { ScreenHeader, whiteSheetStyle } from './ScreenHeader';
import styles from './InterviewPrepare.module.css';

interface InterviewPrepareProps {
  colors: ThemeColors;
  onFinish: () => void;
}

const TOTAL_TIME = 40;

function formatTime(seconds: number): string {
  return `00:${String(Math.max(0, seconds)).padStart(2, '0')}`;
}

export const InterviewPrepare: React.FC<InterviewPrepareProps> = ({ colors, onFinish }) => {
  const [timeLeft, setTimeLeft] = useState(TOTAL_TIME);

  useEffect(() => {
    if (timeLeft <= 0) {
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
            <div className={styles.badge} style={{ backgroundColor: colors.activeText }}>3</div>
            <p className={styles.taskText}>Task 3. Interviewer</p>
          </div>

          <div className={styles.controlsRow}>
            <div className={styles.progressBarWrapper}>
              <div className={styles.statusLabel}>
                <img src="/asserts/Microfon.png" alt="микрофон" className={styles.micIcon} />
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