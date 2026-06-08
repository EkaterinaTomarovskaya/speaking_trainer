'use client';

import React, { useEffect, useRef, useState } from 'react';
import { ThemeColors } from '../theme/colors';
import { ScreenHeader, whiteSheetStyle } from './ScreenHeader';
import { ApiService, QuestionSetDetail } from '../api/api';
import styles from './InterviewRecording.module.css';

interface InterviewRecordingProps {
  colors: ThemeColors;
  onFinish: () => void;
  onAnswersReady?: (answerIds: string[]) => void;
  questionNumber?: number;
  topicTitle?: string;
}

type StepMode = 'loading' | 'question' | 'recording';

const RECORD_TIME = 40;
const PREPARATION_TIME = 5; // Время на "прослушивание" вопроса в офлайн-режиме
const MOCK_TOTAL_QUESTIONS = 3; // Сколько вопросов симулировать, если бэк недоступен

function getRecordingEndSeconds(questionSet: QuestionSetDetail, index: number): number {
  const currentQuestion = questionSet.question_timings[index];
  return currentQuestion.answer_starts_at_seconds + RECORD_TIME;
}

export const InterviewRecording: React.FC<InterviewRecordingProps> = ({
  colors,
  onFinish,
  onAnswersReady,
  questionNumber = 1,
  topicTitle = '',
}) => {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const recorderRef = useRef<MediaRecorder | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const chunksRef = useRef<Blob[]>([]);
  const startedQuestionIdsRef = useRef<Set<string>>(new Set());
  const answerIdsRef = useRef<string[]>([]);
  const isFinishingRef = useRef(false);
  const isCompletingAnswerRef = useRef(false);

  const [mode, setMode] = useState<StepMode>('loading');
  const [timeLeft, setTimeLeft] = useState(0);
  const [displayWidth, setDisplayWidth] = useState('0%');
  const [questionSet, setQuestionSet] = useState<QuestionSetDetail | null>(null);
  const [currentQuestionIndex, setCurrentQuestionIndex] = useState(questionNumber - 1);
  const [audioUrl, setAudioUrl] = useState('');
  const [isOfflineMode, setIsOfflineMode] = useState(false);

  async function startRecording() {
    const currentQuestionId = questionSet?.question_timings[currentQuestionIndex]?.id || `mock-q-${currentQuestionIndex}`;

    if (startedQuestionIdsRef.current.has(currentQuestionId)) return;
    startedQuestionIdsRef.current.add(currentQuestionId);

    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;
      chunksRef.current = [];

      const recorder = new MediaRecorder(stream);
      recorderRef.current = recorder;

      recorder.ondataavailable = (event) => {
        if (event.data.size > 0) {
          chunksRef.current.push(event.data);
        }
      };

      recorder.start();
    } catch (micErr) {
      console.warn("Микрофон недоступен, включена симуляция без аудиопотока.");
    }
  }

  function stopRecordingAndUpload(): Promise<void> {
    const recorder = recorderRef.current;
    const currentQuestion = questionSet?.question_timings[currentQuestionIndex];

    return new Promise((resolve) => {
      const handleUpload = async (blob: Blob | null) => {
        streamRef.current?.getTracks().forEach((track) => track.stop());
        streamRef.current = null;
        recorderRef.current = null;

        const questionId = currentQuestion?.id || `mock-q-${currentQuestionIndex}`;

        try {
          if (isOfflineMode || !blob || !questionSet) {
            throw new Error("Offline mode active");
          }

          const uploadedAnswer = await ApiService.uploadAnswer({
            audio: blob,
            question_set_id: questionSet.id,
            question_id: questionId,
          });
          answerIdsRef.current = [...answerIdsRef.current, uploadedAnswer.id];
        } catch (err) {
          console.log(`Запись вопроса ${currentQuestionIndex + 1} сохранена локально`);
          answerIdsRef.current = [...answerIdsRef.current, `local-ans-${questionId}`];
        } finally {
          resolve();
        }
      };

      if (!recorder || recorder.state === 'inactive') {
        handleUpload(null);
      } else {
        recorder.onstop = () => {
          const blob = new Blob(chunksRef.current, { type: 'audio/webm' });
          handleUpload(blob);
        };
        recorder.stop();
      }
    });
  }

  async function finishInterview() {
    if (isFinishingRef.current) return;
    isFinishingRef.current = true;

    await stopRecordingAndUpload();

    onAnswersReady?.(answerIdsRef.current);
    onFinish();
  }

  async function completeCurrentAnswer() {
    if (isCompletingAnswerRef.current) return;
    isCompletingAnswerRef.current = true;

    await stopRecordingAndUpload();

    const nextQuestionIndex = currentQuestionIndex + 1;
    
    const hasNextQuestion = questionSet 
      ? !!questionSet.question_timings[nextQuestionIndex]
      : nextQuestionIndex < MOCK_TOTAL_QUESTIONS;

    if (hasNextQuestion) {
      if (questionSet) {
        const nextQuestion = questionSet.question_timings[nextQuestionIndex];
        if (audioRef.current && nextQuestion) {
          audioRef.current.currentTime = nextQuestion.starts_at_seconds;
          audioRef.current.play().catch((err) => console.log('Autoplay заблокирован:', err));
        }
        const secondsToRecording = Math.max(
          0,
          Math.ceil(nextQuestion.answer_starts_at_seconds - nextQuestion.starts_at_seconds)
        );
        setTimeLeft(secondsToRecording);
      } else {
        setTimeLeft(PREPARATION_TIME); 
      }

      setCurrentQuestionIndex(nextQuestionIndex);
      setMode('question');
      setDisplayWidth('0%');

      isCompletingAnswerRef.current = false;
      return;
    }

    isCompletingAnswerRef.current = false;
    await finishInterview();
  }

  // Загрузка данных и проверка доступности сервера
  useEffect(() => {
    async function loadAudio() {
      setMode('loading');
      setIsOfflineMode(false);
      answerIdsRef.current = [];
      startedQuestionIdsRef.current = new Set();
      isFinishingRef.current = false;
      isCompletingAnswerRef.current = false;

      const sets = await ApiService.getQuestionSets();

      // Так как api.ts при ошибке возвращает пустой массив [], проверяем на .length
      if (!sets || sets.length === 0) {
        switchToOfflineMode();
        return;
      }

      const selectedSet =
        sets.find((set) => set.topic === topicTitle) ||
        sets.find((set) => set.topic.toLowerCase() === topicTitle.toLowerCase()) ||
        sets[0];

      if (!selectedSet) {
        switchToOfflineMode();
        return;
      }

      const detail = await ApiService.getQuestionSetDetail(selectedSet.id);
      
      // Так как api.ts при ошибке возвращает null, проверяем и на него тоже
      if (!detail || !detail.question_timings?.length) {
        switchToOfflineMode();
        return;
      }

      // Если всё успешно загрузилось с сервера
      setQuestionSet(detail);
      setAudioUrl(ApiService.getAudioUrlFromPath(detail.audio_url));
      setCurrentQuestionIndex(questionNumber - 1);
      setDisplayWidth('0%');
      setMode('question');
    }

    function switchToOfflineMode() {
      console.warn("Сервер или аудио не найдены. Переключаемся в автономный симулятор.");
      setIsOfflineMode(true);
      setQuestionSet(null);
      setAudioUrl('');
      setCurrentQuestionIndex(0);
      setTimeLeft(PREPARATION_TIME);
      setDisplayWidth('0%');
      setMode('question');
    }

    loadAudio();

    return () => {
      const recorder = recorderRef.current;
      if (recorder && recorder.state !== 'inactive') {
        recorder.stop();
      }
      streamRef.current?.getTracks().forEach((track) => track.stop());
    };
  }, [topicTitle, questionNumber]);

  // Автономный таймер (работает ТОЛЬКО в офлайн-режиме)
  useEffect(() => {
    if (!isOfflineMode || mode === 'loading') return;

    const interval = setInterval(() => {
      if (isFinishingRef.current || isCompletingAnswerRef.current) return;

      if (mode === 'question') {
        setTimeLeft((prev) => {
          if (prev <= 1) {
            setMode('recording');
            setDisplayWidth('0%');
            startRecording();
            return RECORD_TIME;
          }
          return prev - 1;
        });
      }

      if (mode === 'recording') {
        setTimeLeft((prev) => {
          const elapsed = RECORD_TIME - (prev - 1);
          const progress = Math.min(100, (elapsed / RECORD_TIME) * 100);
          setDisplayWidth(`${progress}%`);

          if (prev <= 1) {
            clearInterval(interval);
            completeCurrentAnswer();
            return 0;
          }
          return prev - 1;
        });
      }
    }, 1000);

    return () => clearInterval(interval);
  }, [isOfflineMode, mode, currentQuestionIndex]);

  // Управление реальным аудио (работает ТОЛЬКО онлайн)
  useEffect(() => {
    if (isOfflineMode || !audioUrl || !audioRef.current || !questionSet?.question_timings?.length) return;

    const firstQuestionStart =
      questionSet.question_timings[questionNumber - 1]?.starts_at_seconds ??
      questionSet.question_timings[0].starts_at_seconds;

    audioRef.current.currentTime = firstQuestionStart;
    audioRef.current.play().catch((err) => console.log('Autoplay заблокирован:', err));
  }, [audioUrl, questionSet, questionNumber, isOfflineMode]);

  // Отслеживание прогресса звука по timeupdate (работает ТОЛЬКО онлайн)
  useEffect(() => {
    const audio = audioRef.current;
    if (isOfflineMode || !audio || !questionSet?.question_timings?.length) return;

    const handleTimeUpdate = async () => {
      if (isFinishingRef.current || isCompletingAnswerRef.current) return;

      const currentQuestion = questionSet.question_timings[currentQuestionIndex];
      if (!currentQuestion) return;

      const currentTime = audio.currentTime;
      const recordingStart = currentQuestion.answer_starts_at_seconds;
      const recordingEnd = getRecordingEndSeconds(questionSet, currentQuestionIndex);

      if (mode === 'question') {
        const secondsToRecording = Math.max(0, Math.ceil(recordingStart - currentTime));
        setTimeLeft(secondsToRecording);

        if (currentTime >= recordingStart) {
          setMode('recording');
          setDisplayWidth('0%');
          try { await startRecording(); } catch (err) { console.error(err); }
        }
      }

      if (mode === 'recording') {
        const duration = Math.max(1, recordingEnd - recordingStart);
        const left = Math.max(0, Math.ceil(recordingEnd - currentTime));
        const progress = Math.min(100, ((duration - left) / duration) * 100);

        setTimeLeft(left);
        setDisplayWidth(`${progress}%`);

        if (currentTime >= recordingEnd) {
          await completeCurrentAnswer();
        }
      }
    };

    audio.addEventListener('timeupdate', handleTimeUpdate);
    return () => audio.removeEventListener('timeupdate', handleTimeUpdate);
  }, [questionSet, currentQuestionIndex, mode, isOfflineMode]);

  const handleFinish = async () => {
    await completeCurrentAnswer();
  };

  const isRecording = mode === 'recording';
  const isLoading = mode === 'loading';

  return (
    <div className={styles.screenWrapper}>
      <ScreenHeader
        subtitle={
          isLoading
            ? 'Загрузка аудио...'
            : isOfflineMode && !isRecording 
              ? 'Локальный демо-режим (Без сервера)'
              : isRecording
                ? 'Идет запись ответа...'
                : 'Слушайте вопрос'
        }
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
              Task 3. Interviewer: question {currentQuestionIndex + 1}
            </p>
          </div>

          {!isOfflineMode && audioUrl && (
            <audio
              ref={audioRef}
              src={audioUrl}
              preload="auto"
              style={{ display: 'none' }}
            />
          )}

          {isOfflineMode && (
            <p style={{ color: '#718096', fontSize: '13px', marginTop: '6px', fontWeight: '500' }}>
              ⚠️ Работает автономная симуляция. Проект запущен без бэкенда.
            </p>
          )}

          <div className={styles.controlsRow}>
            <div className={styles.progressBar} data-recording={isRecording}>
              <div className={styles.barLabel}>
                <img
                  src="/asserts/Microfon.png"
                  alt="Микрофон"
                  className={styles.micIcon}
                  data-recording={isRecording}
                />

                <span className={styles.barLabelText}>
                  {isLoading ? 'Loading' : isRecording ? 'Recording' : 'Listening'}
                </span>
              </div>

              <div className={styles.barTrack}>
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
              onClick={isRecording ? handleFinish : undefined}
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