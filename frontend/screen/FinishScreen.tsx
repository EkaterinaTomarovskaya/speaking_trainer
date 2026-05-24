'use client';
import React from 'react';
import { ThemeColors } from '../theme/colors';
import { ScreenHeader, whiteSheetStyle } from './ScreenHeader';
import styles from './FinishScreen.module.css';

interface FinishScreenProps {
  colors: ThemeColors;
  topicTitle: string;
  onShowResults?: () => void;
  onGoHome?: () => void;
}

export const FinishScreen: React.FC<FinishScreenProps> = ({
  colors,
  topicTitle,
  onShowResults,
  onGoHome,
}) => {
  return (
    <div className={styles.wrapper}>
      <ScreenHeader subtitle="Тестирование завершено" subtitleColor={colors.activeText} />

      <div style={whiteSheetStyle}>
        <div className={styles.card}>
          <div className={styles.contentBox}>
            <h2 className={styles.title}>Thank you for the interview</h2>
            
            <div className={styles.buttons}>
              <button onClick={onShowResults} className={styles.primaryBtn}>
                Показать результаты
              </button>
              
              <button onClick={onGoHome} className={styles.secondaryBtn}>
                Вернуться на главную
              </button>
            </div>

          </div>
        </div>
      </div>
    </div>
  );
};