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

type StepMode = 'loading' | 'question' | 'recording' | 'error';

const RECORD_TIME = 40;

function getRecordingEndSeconds(questionSet: QuestionSetDetail, index: number): number {
  const currentQuestion = questionSet.question_timings[index];
  const nextQuestion = questionSet.question_timings[index + 1];

  if (nextQuestion) {
    return nextQuestion.starts_at_seconds;
  }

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
  const [error, setError] = useState('');

  async function startRecording() {
    if (!questionSet) return;

    const currentQuestion = questionSet.question_timings[currentQuestionIndex];
    if (!currentQuestion) return;

    if (startedQuestionIdsRef.current.has(currentQuestion.id)) return;
    startedQuestionIdsRef.current.add(currentQuestion.id);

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
  }

  function stopRecordingAndUpload(): Promise<void> {
    const recorder = recorderRef.current;
    const currentQuestion = questionSet?.question_timings[currentQuestionIndex];

    if (!recorder || recorder.state === 'inactive' || !questionSet || !currentQuestion) {
      return Promise.resolve();
    }

    return new Promise((resolve) => {
      recorder.onstop = async () => {
        const blob = new Blob(chunksRef.current, { type: 'audio/webm' });

        streamRef.current?.getTracks().forEach((track) => track.stop());
        streamRef.current = null;
        recorderRef.current = null;

        try {
          const uploadedAnswer = await ApiService.uploadAnswer({
            audio: blob,
            question_set_id: questionSet.id,
            question_id: currentQuestion.id,
          });

          answerIdsRef.current = [...answerIdsRef.current, uploadedAnswer.id];
          console.log('Ответ загружен:', uploadedAnswer);
        } catch (err) {
          console.error('Ошибка загрузки ответа:', err);
        } finally {
          resolve();
        }
      };

      recorder.stop();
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

  if (!questionSet) {
    isCompletingAnswerRef.current = false;
    await finishInterview();
    return;
  }

  const nextQuestionIndex = currentQuestionIndex + 1;
  const nextQuestion = questionSet.question_timings[nextQuestionIndex];

  if (nextQuestion) {
    const audio = audioRef.current;

    if (audio) {
      audio.currentTime = nextQuestion.starts_at_seconds;
      audio.play().catch((err) => {
        console.log('Autoplay заблокирован браузером, нажмите Play вручную:', err);
      });
    }

    setCurrentQuestionIndex(nextQuestionIndex);
    setMode('question');
    setDisplayWidth('0%');

    const secondsToRecording = Math.max(
      0,
      Math.ceil(nextQuestion.answer_starts_at_seconds - nextQuestion.starts_at_seconds)
    );

    setTimeLeft(secondsToRecording);

    isCompletingAnswerRef.current = false;
    return;
  }

  isCompletingAnswerRef.current = false;
  await finishInterview();
}

  useEffect(() => {
    async function loadAudio() {
      try {
        setMode('loading');
        setError('');
        answerIdsRef.current = [];
        startedQuestionIdsRef.current = new Set();
        isFinishingRef.current = false;
        isCompletingAnswerRef.current = false;

        const sets = await ApiService.getQuestionSets();

        const selectedSet =
          sets.find((set) => set.topic === topicTitle) ||
          sets.find((set) => set.topic.toLowerCase() === topicTitle.toLowerCase()) ||
          sets[0];

        if (!selectedSet) {
          throw new Error('Аудио для интервью не найдено');
        }

        const detail = await ApiService.getQuestionSetDetail(selectedSet.id);

        if (!detail) {
          throw new Error('Данные интервью не найдены');
        }

        if (!detail.question_timings?.length) {
          throw new Error('Таймкоды вопросов не найдены');
        }

        setQuestionSet(detail);
        setAudioUrl(ApiService.getAudioUrlFromPath(detail.audio_url));
        setCurrentQuestionIndex(questionNumber - 1);
        setDisplayWidth('0%');
        setMode('question');
      } catch (err: any) {
        setError(err.message || 'Не удалось загрузить аудио');
        setMode('error');
      }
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

  useEffect(() => {
    if (!audioUrl) return;
    if (!audioRef.current) return;
    if (!questionSet?.question_timings?.length) return;

    const firstQuestionStart =
      questionSet.question_timings[questionNumber - 1]?.starts_at_seconds ??
      questionSet.question_timings[0].starts_at_seconds;

    audioRef.current.currentTime = firstQuestionStart;

    audioRef.current.play().catch((err) => {
      console.log('Autoplay заблокирован браузером, нажмите Play вручную:', err);
    });
  }, [audioUrl, questionSet, questionNumber]);

  useEffect(() => {
    const audio = audioRef.current;
    if (!audio || !questionSet?.question_timings?.length) return;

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

          try {
            await startRecording();
          } catch (err: any) {
            setError(err.message || 'Не удалось начать запись');
            setMode('error');
          }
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

    return () => {
      audio.removeEventListener('timeupdate', handleTimeUpdate);
    };
  }, [questionSet, currentQuestionIndex, mode, onFinish, onAnswersReady]);

  const handleFinish = async () => {
    await completeCurrentAnswer();
  };

  const isRecording = mode === 'recording';
  const isLoading = mode === 'loading';
  const isError = mode === 'error';

  return (
    <div className={styles.screenWrapper}>
      <ScreenHeader
        subtitle={
          isLoading
            ? 'Загрузка аудио...'
            : isError
              ? 'Ошибка загрузки аудио'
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
              {questionSet
                ? `Task 3. Interviewer: question ${currentQuestionIndex + 1}`
                : `Task 3. Interviewer: question ${questionNumber}`}
            </p>
          </div>

          {audioUrl && (
            <audio
              ref={audioRef}
              src={audioUrl}
              controls
              preload="auto"
              style={{ width: '100%', marginTop: 16 }}
            />
          )}

          {isError && (
            <p className={styles.taskText}>
              {error}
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