'use client';
import React, { useEffect, useState } from 'react';
import styles from './UnderDevelopmentScreen.module.css';

interface UnderDevelopmentScreenProps {
  taskNumber: number;
}

const TASK_LABELS: Record<number, string> = {
  1: 'Задание 1',
  2: 'Задание 2',
  4: 'Задание 4',
};

const TASK_DESCRIPTIONS: Record<number, string> = {
  1: 'Описание изображения',
  2: 'Диалог с экзаменатором',
  4: 'Монолог на заданную тему',
};

export const UnderDevelopmentScreen: React.FC<UnderDevelopmentScreenProps> = ({
  taskNumber,
}) => {
  const [mounted, setMounted] = useState(false);

  useEffect(() => {
    setMounted(true);
    document.documentElement.style.overflow = 'hidden';
    document.body.style.overflow = 'hidden';
    document.body.style.height = '100vh';
    return () => {
      document.documentElement.style.overflow = '';
      document.body.style.overflow = '';
      document.body.style.height = '';
    };
  }, []);

  // useMemo убран — теперь mounted просто передаётся как data-атрибут в CSS.
  // CSS сам переключает opacity и transform через .card[data-mounted="true"].
  // Никакого JS-вычисления стилей не нужно.

  const label = TASK_LABELS[taskNumber] ?? `Задание ${taskNumber}`;
  const description = TASK_DESCRIPTIONS[taskNumber] ?? '';

  return (
    <div className={styles.wrapper}>
      <div className={styles.card} data-mounted={mounted}>
        <div className={styles.iconStage}>
          <div className={styles.ringPulse} />
          <div className={styles.ringOuter} />
          <div className={styles.ringInner} />
          <div className={styles.iconCore}>
            <span className={styles.iconEmoji}>Logo</span>
          </div>
        </div>

        <h1 className={styles.title}>{label}</h1>
        {description && <p className={styles.subtitle}>{description}</p>}

        <div className={styles.divider} />

        <p className={styles.desc}>
          Мы активно работаем над этим разделом. Скоро он станет доступен — следите за обновлениями!
        </p>

        <div className={styles.dots}>
          <div className={styles.dot} />
          <div className={styles.dot} />
          <div className={styles.dot} />
        </div>

        <div className={styles.tag}>
          <span className={styles.tagDot} />
          Раздел скоро будет готов
        </div>
      </div>
    </div>
  );
};