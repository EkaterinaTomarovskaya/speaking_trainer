'use client';
import React, { useState, useEffect } from 'react';
import { ThemeColors } from '../theme/colors';
import { CountdownCircle } from '../components/CountdownCircle';
import { ScreenHeader, whiteSheetStyle } from './ScreenHeader';
import styles from './InterviewCountdown.module.css';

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
    <div className={styles.screenWrapper}>
      <ScreenHeader subtitle="Начало тестирования" subtitleColor={colors.activeText} />

      <div style={whiteSheetStyle}>
        <div className={styles.card}>
          <div className={styles.countdownBox}>
            {/* Единственное отличие от InterviewProcess — текст заголовка */}
            <h2 className={styles.title}>Be ready to answer</h2>
            <div className={styles.circleWrapper}>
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