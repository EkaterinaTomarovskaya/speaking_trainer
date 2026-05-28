'use client';

import React, { useEffect, useMemo, useState } from 'react';
import { ThemeColors } from '../theme/colors';
import { ScreenHeader, whiteSheetStyle } from './ScreenHeader';
import { ApiService, FeedbackResponse } from '../api/api';
import styles from './InterviewQuestionResultScreen.module.css';

interface InterviewQuestionResultScreenProps {
  colors: ThemeColors;
  answerIds?: string[];
  onBack?: () => void;
  onNext?: () => void;
}

interface CriterionView {
  title: string;
  score: number | null;
  maxScore: number;
  comment: string;
}

function getCriteria(feedback: FeedbackResponse | null): CriterionView[] {
  if (!feedback || !feedback.criteria) {
    return [
      { title: 'Решение коммуникативной задачи (РКЗ)', score: null, maxScore: 4, comment: 'Результат пока не получен.' },
      { title: 'Организация высказывания',              score: null, maxScore: 1, comment: 'Результат пока не получен.' },
      { title: 'Языковое оформление',                   score: null, maxScore: 5, comment: 'Результат пока не получен.' },
    ];
  }

  const { communication, organization, language } = feedback.criteria;

  return [
    {
      title:    communication?.title    || 'Решение коммуникативной задачи (РКЗ)',
      score:    communication?.score    ?? null,
      maxScore: communication?.max_score ?? 4,
      comment:  communication?.comment  || '',
    },
    {
      title:    organization?.title    || 'Организация высказывания',
      score:    organization?.score    ?? null,
      maxScore: organization?.max_score ?? 1,
      comment:  organization?.comment  || '',
    },
    {
      title:    language?.title    || 'Языковое оформление',
      score:    language?.score    ?? null,
      maxScore: language?.max_score ?? 5,
      comment:  language?.comment  || '',
    },
  ];
}

async function getFeedbackWithRetry(
  answerId: string,
  maxAttempts = 15,        // максимум ~30 секунд
  intervalMs = 2000
): Promise<FeedbackResponse> {
  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    try {
      const data = await ApiService.getFeedbackByAnswer(answerId);

      if ((data as any).status === 'pending') {
        await new Promise(r => setTimeout(r, intervalMs));
        continue;
      }

      return data;
    } catch (error: any) {
      const msg = String(error?.message || '').toLowerCase();
      const isPending =
        msg.includes('not found') ||
        msg.includes('404') ||
        msg.includes('pending');

      if (!isPending) throw error;

      await new Promise(r => setTimeout(r, intervalMs));
    }
  }

  throw new Error('Сервер не успел сформировать результат. Попробуйте зайти позже.');
}

export const InterviewQuestionResultScreen: React.FC<InterviewQuestionResultScreenProps> = ({
  colors,
  answerIds: answerIdsProp,
  onBack,
  onNext,
}) => {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [feedbacks, setFeedbacks] = useState<(FeedbackResponse | null)[]>([]);
  const [errors, setErrors]       = useState<(string | null)[]>([]);
  const [loading, setLoading]     = useState<boolean[]>([]);

  const answerIds = useMemo<string[]>(() => {
    if (answerIdsProp?.length) return answerIdsProp;
    if (typeof window === 'undefined') return [];
    try {
      const saved = sessionStorage.getItem('answerIds');
      return saved ? (JSON.parse(saved) as string[]) : [];
    } catch {
      return [];
    }
  }, [answerIdsProp]);

  useEffect(() => {
    if (!answerIds.length) return;

    setCurrentIndex(0);
    setFeedbacks(new Array(answerIds.length).fill(null));
    setErrors(new Array(answerIds.length).fill(null));
    setLoading(new Array(answerIds.length).fill(true));

    answerIds.forEach((id, i) => {
      getFeedbackWithRetry(id)
        .then(data => {
          setFeedbacks(prev => { const next = [...prev]; next[i] = data; return next; });
          setErrors(prev =>   { const next = [...prev]; next[i] = null; return next; });
        })
        .catch(() => {
          setErrors(prev => {
            const next = [...prev];
            next[i] = 'Результат ещё формируется. Попробуйте позже.';
            return next;
          });
        })
        .finally(() => {
          setLoading(prev => { const next = [...prev]; next[i] = false; return next; });
        });
    });
  }, [answerIds]);

  const feedback      = feedbacks[currentIndex] ?? null;
  const error         = errors[currentIndex]    ?? null;
  const isLoading     = loading[currentIndex]   ?? true;
  const criteria      = useMemo(() => getCriteria(feedback), [feedback]);
  const totalScore    = feedback?.total_score ?? null;
  const maxScore      = feedback?.max_score   ?? 6;
  const questionNumber = feedback?.question_number ?? currentIndex + 1;

  if (!answerIds.length) {
    return (
      <div className={styles.wrapper}>
        <ScreenHeader subtitle="Результаты тестирования" subtitleColor={colors.activeText} />
        <div style={whiteSheetStyle}>
          <p style={{ padding: 24 }}>Не найдены ID ответов. Пройдите интервью заново.</p>
        </div>
      </div>
    );
  }

  return (
    <div className={styles.wrapper}>
      <ScreenHeader subtitle="Результаты тестирования" subtitleColor={colors.activeText} />

      <div style={whiteSheetStyle}>
        <div className={styles.content}>

          {/* Навигация по вопросам */}
          {answerIds.length > 1 && (
            <div style={{ display: 'flex', gap: 8, marginBottom: 16, flexWrap: 'wrap' }}>
              {answerIds.map((_, i) => (
                <button
                  key={i}
                  onClick={() => setCurrentIndex(i)}
                  style={{
                    padding: '6px 14px',
                    borderRadius: 8,
                    border: 'none',
                    cursor: 'pointer',
                    fontWeight: currentIndex === i ? 700 : 400,
                    backgroundColor: currentIndex === i ? colors.activeText : '#E2E8F0',
                    color: currentIndex === i ? '#fff' : '#333',
                  }}
                >
                  Вопрос {i + 1}
                </button>
              ))}
            </div>
          )}

          {/* Карточка ответа */}
          <section className={styles.answerCard}>
            <p className={styles.question}>
              <span className={styles.badge} style={{ backgroundColor: colors.activeText }}>3</span>
              Вопрос {questionNumber}
              {feedback?.question_text && (
                <> : <strong>{feedback.question_text}</strong></>
              )}
            </p>

            <p className={styles.answer}>
              <span>Ваш ответ:</span>{' '}
              {feedback?.transcription || 'Транскрипция ещё не получена.'}
            </p>

            {isLoading && <p className={styles.summary}>Результат формируется...</p>}
            {error     && <p className={styles.errorText}>{error}</p>}
          </section>

{/* Карточка баллов */}
<section className={styles.scoreCard}>
  <div className={styles.scoreTop}>
    <div className={styles.circleWrap}>
      <svg width="90" height="90" viewBox="0 0 90 90" style={{ transform: 'rotate(-90deg)' }}>
        <circle cx="45" cy="45" r="38" fill="none" stroke="var(--color-border-secondary)" strokeWidth="7" />
        <circle
          cx="45" cy="45" r="38" fill="none"
          stroke={totalScore !== null && totalScore / maxScore >= 0.8 ? '#639922' : '#C2C728'}
          strokeWidth="7"
          strokeDasharray={`${2 * Math.PI * 38}`}
          strokeDashoffset={totalScore !== null ? `${2 * Math.PI * 38 * (1 - totalScore / maxScore)}` : `${2 * Math.PI * 38}`}
          strokeLinecap="round"
        />
      </svg>
      <div className={styles.circleCenter}>
        {totalScore === null ? `-/${maxScore}` : `${totalScore}/${maxScore}`}
      </div>
    </div>
    <div className={styles.scoreMeta}>
      <strong className={styles.scoreTitle}>Результат вопроса {questionNumber}</strong>
      <span className={styles.scoreSub}>детализация по критериям</span>
    </div>
  </div>

  <div className={styles.criteriaGrid}>
    {criteria.map(criterion => (
      <div className={styles.criteriaBox} key={criterion.title}>
        <div className={styles.criteriaHeader}>
          <strong>{criterion.title}</strong>
          <span className={criterion.score === null || criterion.score < criterion.maxScore ? styles.warn : styles.good}>
            {criterion.score === null ? `-/${criterion.maxScore}` : `${criterion.score}/${criterion.maxScore}`}
          </span>
        </div>
        <p>{criterion.comment}</p>
      </div>
    ))}
  </div>

  {feedback?.recommendations?.length ? (
    <div className={styles.recommendations}>
      <strong>Что улучшить:</strong>
      <ul>{feedback.recommendations.map(item => <li key={item}>{item}</li>)}</ul>
    </div>
  ) : null}

  <div className={styles.buttons}>
    <button type="button" className={styles.backBtn} onClick={onBack}>Назад</button>
    <button type="button" className={styles.nextBtn} onClick={onNext}>Далее</button>
  </div>
</section>

        </div>
      </div>
    </div>
  );
};