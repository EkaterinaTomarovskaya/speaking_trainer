'use client';
import React, { useState, useEffect } from 'react';
import { ThemeColors } from '../theme/colors';
import { ScreenHeader } from '../screen/ScreenHeader'; 
import styles from './InterviewProcessCard.module.css';

interface InterviewProcessCardProps {
  colors: ThemeColors;
  badgeNumber?: string | number;
  titleText: string;
  descriptionText?: string;
  totalTime: number;
  isButtonDisabled?: boolean;
  buttonText: string;
  onTimerEnd: () => void;
  onButtonClick: () => void;
}

export const InterviewProcessCard: React.FC<InterviewProcessCardProps> = ({
  colors,
  badgeNumber = '3',
  titleText,
  descriptionText,
  totalTime,
  isButtonDisabled = false,
  buttonText,
  onTimerEnd,
  onButtonClick,
}) => {
  const [timeLeft, setTimeLeft] = useState(totalTime);

  useEffect(() => {
    if (timeLeft <= 0) {
      onTimerEnd();
      return;
    }

    const intervalId = setInterval(() => {
      setTimeLeft((prev) => prev - 1);
    }, 1000);

    return () => clearInterval(intervalId);
  }, [timeLeft, onTimerEnd]);

  const formatTime = (seconds: number) => {
    const s = Math.max(0, seconds);
    return `00:${String(s).padStart(2, '0')}`;
  };

  const progressWidth = `${((totalTime - timeLeft) / totalTime) * 100}%`;

  return (
    <div className={styles.screenWrapper}>
      <ScreenHeader subtitle="Задание началось" />

      <div className={styles.whiteSheet}>
        <div className={styles.taskCard}>
          <div className={styles.taskContent}>
            <div className={styles.badge} style={{ backgroundColor: colors.activeText }}>
              {badgeNumber}
            </div>
            <div className={styles.textContainer}>
              <p className={styles.taskTitle}>{titleText}</p>
              {descriptionText && <p className={styles.taskDescription}>{descriptionText}</p>}
            </div>
          </div>

          <div className={styles.controlsRow}>
            <div className={styles.progressBarWrapper}>
              <div className={styles.statusLabel}>
                <img src="/assets/microphone.png" alt="mic" className={styles.micIcon} />
                <span className={styles.preparationText}>Preparation</span>
              </div>
              <div className={styles.barBackground}>
                <div className={styles.barFill} style={{ width: progressWidth }} />
              </div>
              <div className={styles.timer}>{formatTime(timeLeft)}</div>
            </div>

            <button
              onClick={onButtonClick}
              disabled={isButtonDisabled}
              className={styles.actionBtn}
              style={{ backgroundColor: isButtonDisabled ? '#929EAC' : colors.activeText }}
            >
              {buttonText}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};