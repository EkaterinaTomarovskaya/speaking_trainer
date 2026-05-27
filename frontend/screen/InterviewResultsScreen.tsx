'use client';

import React from 'react';
import { ThemeColors } from '../theme/colors';
import { ScreenHeader, whiteSheetStyle } from './ScreenHeader';
import styles from './InterviewResultsScreen.module.css';

interface InterviewResultsScreenProps {
  colors: ThemeColors;
  topicTitle?: string;
  onNext?: () => void;
}

export const InterviewResultsScreen: React.FC<InterviewResultsScreenProps> = ({
  colors,
  topicTitle,
  onNext,
}) => {
  return (
    <div className={styles.wrapper}>
      <ScreenHeader
        subtitle="Результаты тестирования"
        subtitleColor={colors.activeText}
      />

      <div style={whiteSheetStyle}>
        <div className={styles.card}>
          <div className={styles.contentBox}>
            <div className={styles.taskContent}>
              <div
                className={styles.badge}
                style={{ backgroundColor: colors.activeText }}
              >
                3
              </div>

              <p className={styles.taskText}>
                Task 3. You are going to give an interview. You have to answer
                five questions. Give full answers to the questions (2–3
                sentences). Remember that you have 40 seconds to answer each
                question.
              </p>
            </div>

            <p className={styles.interviewerText}>
              <strong>
                Interviewer: Hello everybody! It’s Teenagers Round the World
                Channel. Our guest today is a teenager from Russia and we are
                of view on this issue. Please answer five questions. So, let’s
                get started.
              </strong>
            </p>

            <ol className={styles.questions}>
              <li>Is it easy for you to make friends?</li>
              <li>
                How much time a week do you spend with your friends? What do you
                usually do together?
              </li>
              <li>Is friendship important to you? Why?</li>
              <li>What are the qualities of a good friend?</li>
              <li>What can you tell our listeners about your best friend?</li>
            </ol>

            {topicTitle && (
              <p className={styles.topicText}>
                Topic: {topicTitle}
              </p>
            )}

            <div className={styles.buttons}>
              <button
                type="button"
                onClick={onNext}
                className={styles.primaryBtn}
              >
                Далее
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};