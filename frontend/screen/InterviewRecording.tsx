'use client';
import React, { useState, useEffect } from 'react';
import { ThemeColors } from '../theme/colors';
import { ScreenHeader, whiteSheetStyle } from './ScreenHeader';
import styles from './InterviewRecording.module.css';

interface InterviewRecordingProps {
  colors: ThemeColors;
  onFinish: () => void;
  questionNumber?: number;
}

type StepMode = 'question' | 'recording';

const QUESTION_TIME = 5;
const RECORD_TIME = 40;

export const InterviewRecording: React.FC<InterviewRecordingProps> = ({
  colors,
  onFinish,
  questionNumber = 1,
}) => {
  const [mode, setMode] = useState<StepMode>('question');
  const [timeLeft, setTimeLeft] = useState(QUESTION_TIME);
  const [displayWidth, setDisplayWidth] = useState('0%');

  // ЭФФЕКТ 1: Обычный отсчет времени каждую секунду
  useEffect(() => {
    const id = setInterval(() => {
      setTimeLeft((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(id);
  }, []);

  // ЭФФЕКТ 2: ИСПРАВЛЕННЫЙ КУСОК (Логика переключения шагов и анимация прогресс-бара)
  useEffect(() => {
    if (timeLeft === 0) {
      if (mode === 'question') {
        setMode('recording');
        setDisplayWidth('0%');
        setTimeLeft(RECORD_TIME);
      } else {
        onFinish();
      }
    }

    if (mode === 'recording' && timeLeft > 0) {
      setDisplayWidth(`${((RECORD_TIME - timeLeft) / RECORD_TIME) * 100}%`);
    }
  }, [timeLeft, mode, onFinish]);

  const isRecording = mode === 'recording';

  return (
    <div className={styles.screenWrapper}>
      <ScreenHeader
        subtitle={isRecording ? 'Идет запись ответа...' : 'Слушайте вопрос'}
        subtitleColor={isRecording ? '#E67E22' : colors.activeText}
      />

      <div style={whiteSheetStyle}>
        <div className={styles.taskCard}>
          <div className={styles.taskContent}>
            <div
              className={styles.badge}
              style={{ backgroundColor: colors.activeText }}
            >
              3
            </div>
            <p className={styles.taskText}>
              Task 3. Interviewer: question {questionNumber}
            </p>
          </div>

          <div className={styles.controlsRow}>
            <div
              className={styles.progressBar}
              data-recording={isRecording}
            >
              <div className={styles.barLabel}>
                <img
                  src="/asserts/Microfon.png"
                  alt="Микрофон"
                  className={styles.micIcon}
                  data-recording={isRecording}
                />
                <span className={styles.barLabelText}>
                  {isRecording ? 'Recording' : 'Listening'}
                </span>
              </div>

              <div className={styles.barTrack}>
                {/* width и backgroundColor — инлайн, потому что анимируются каждую секунду */}
                <div
                  className={styles.barFill}
                  style={{
                    width: isRecording ? displayWidth : '0%',
                    backgroundColor: isRecording ? '#E67E22' : 'transparent',
                  }}
                />
              </div>

              <div className={styles.timer}>
                00:{String(timeLeft).padStart(2, '0')}
              </div>
            </div>

            <button
              className={styles.finishBtn}
              disabled={!isRecording}
              onClick={isRecording ? onFinish : undefined}
              style={{ backgroundColor: isRecording ? '#3182CE' : '#929EAC' }}
            >
              Завершить
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};