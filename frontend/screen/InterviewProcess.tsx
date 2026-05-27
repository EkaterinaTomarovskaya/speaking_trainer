'use client';
import React, { useState, useEffect } from 'react';
import { ThemeColors } from '../theme/colors';
import { CountdownCircle } from '../components/CountdownCircle';
import { ScreenHeader, whiteSheetStyle } from './ScreenHeader';
import styles from './InterviewCountdown.module.css';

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
    <div className={styles.screenWrapper}>
      <ScreenHeader subtitle="Начало тестирования" subtitleColor={colors.activeText} />

      <div style={whiteSheetStyle}>
        <div className={styles.card}>
          <div className={styles.countdownBox}>
            <h2 className={styles.title}>Be ready for the test</h2>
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

const cardStyle: React.CSSProperties = {
  backgroundColor: '#ffffff',
  borderRadius: '24px',
  padding: '80px 230px',
  boxShadow: '0 10px 30px rgba(0,0,0,0.05), 0 1px 8px rgba(0,0,0,0.02)',
  maxWidth: '1000px',
  width: '100%',
  margin: '0 auto',
  display: 'flex',
  flexDirection: 'column',
  alignItems: 'center',
  justifyContent: 'center',
  border: '1px solid rgba(0,0,0,0.03)',
};

const countdownBoxStyle: React.CSSProperties = {
  display: 'flex',
  flexDirection: 'column',
  alignItems: 'center',
  textAlign: 'center',
};

const countdownTitleStyle: React.CSSProperties = {
  fontSize: '24px',
  marginBottom: '30px',
  color: '#2D3E50',
  fontWeight: '600',
};

const circleWrapperStyle: React.CSSProperties = {
  display: 'flex',
  justifyContent: 'center',
  alignItems: 'center',
};