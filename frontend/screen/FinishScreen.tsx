'use client';
import React, { useState } from 'react';
import { ThemeColors } from '../theme/colors';
import { ScreenHeader, whiteSheetStyle } from './ScreenHeader';
import { ApiService, AnswerResponse, FeedbackResponse } from '../api/api';
import styles from './FinishScreen.module.css';

interface FinishScreenProps {
  colors: ThemeColors;
  topicTitle: string;
  answerId?: string;
  onShowResults?: () => void;
  onGoHome?: () => void;
}

export const FinishScreen: React.FC<FinishScreenProps> = ({
  colors,
  topicTitle,
  answerId,
  onShowResults,
  onGoHome,
}) => {
  const [loading, setLoading] = useState(false);
  const [answer, setAnswer] = useState<AnswerResponse | null>(null);
  const [feedback, setFeedback] = useState<FeedbackResponse | null>(null);
  const [error, setError] = useState('');

  const handleShowResults = async () => {
    if (!answerId) {
      onShowResults?.();
      return;
    }

    try {
      setLoading(true);
      setError('');

      const [answerData, feedbackData] = await Promise.all([
        ApiService.getAnswer(answerId),
        ApiService.getFeedbackByAnswer(answerId),
      ]);

      setAnswer(answerData);
      setFeedback(feedbackData);

      onShowResults?.();
    } catch (err: any) {
      setError(err.message || 'Не удалось загрузить результаты');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className={styles.wrapper}>
      <ScreenHeader subtitle="Тестирование завершено" subtitleColor={colors.activeText} />
      
      <div style={whiteSheetStyle}>
        <div className={styles.card}>
          <div className={styles.contentBox}>
            <h2 className={styles.title}>Thank you for the interview</h2>

            {topicTitle && (
              <p className={styles.text}>
                Topic: {topicTitle}
              </p>
            )}

            {error && (
              <p className={styles.text} style={{ color: '#dc2626' }}>
                {error}
              </p>
            )}

            {answer && (
              <div className={styles.resultBox}>
                <p className={styles.text}>Answer status: {answer.status}</p>
                <p className={styles.text}>Answer ID: {answer.id}</p>
              </div>
            )}

            {feedback && (
              <div className={styles.resultBox}>
                <pre className={styles.text}>
                  {JSON.stringify(feedback, null, 2)}
                </pre>
              </div>
            )}

            <div className={styles.buttons}>
              <button
                onClick={handleShowResults}
                className={styles.primaryBtn}
                disabled={loading}
              >
                {loading ? 'Загрузка...' : 'Показать результаты'}
              </button>

              <button
                onClick={onGoHome}
                className={styles.secondaryBtn}
                disabled={loading}
              >
                Вернуться на главную
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};