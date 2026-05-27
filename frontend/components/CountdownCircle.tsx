'use client';
import React from 'react';
import { ThemeColors } from '../theme/colors';

interface CountdownCircleProps {
  seconds: number;
  totalSeconds: number;
  colors: ThemeColors;
}

const RADIUS = 54;
const STROKE_WIDTH = 8;
const SIZE = 120;
const CENTER = SIZE / 2;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

export const CountdownCircle: React.FC<CountdownCircleProps> = ({
  seconds,
  totalSeconds,
  colors,
}) => {

  const progress = seconds / totalSeconds;
  const offset = CIRCUMFERENCE * (1 - progress);

  return (
    <div style={styles.container}>
      <svg width={SIZE} height={SIZE} style={styles.svg}>
        {/* Фоновый круг — серый, всегда полный */}
        <circle
          cx={CENTER}
          cy={CENTER}
          r={RADIUS}
          fill="none"
          stroke="#E2E8F0"
          strokeWidth={STROKE_WIDTH}
        />
        {/* Активный круг — убывает по мере отсчёта */}
        <circle
          cx={CENTER}
          cy={CENTER}
          r={RADIUS}
          fill="none"
          stroke={colors.button}
          strokeWidth={STROKE_WIDTH}
          strokeDasharray={CIRCUMFERENCE}
          strokeDashoffset={offset}
          strokeLinecap="round"
          style={{ transition: 'stroke-dashoffset 1s cubic-bezier(0.4, 0, 0.2, 1)' }}
        />
      </svg>
      <span style={{ ...styles.number, color: colors.button }}>
        {seconds}
      </span>
    </div>
  );
};

const styles: Record<string, React.CSSProperties> = {
  container: {
    position: 'relative',
    width: '120px',
    height: '120px',
    display: 'flex',
    alignItems: 'center',
    justifyContent: 'center',
  },
  svg: {
    position: 'absolute',
    transform: 'rotate(-90deg)', //отсчет сверху
  },
  number: {
    fontSize: '56px',
    fontWeight: '700',
    fontVariantNumeric: 'tabular-nums', // для ровного расположения цифр
  },
};