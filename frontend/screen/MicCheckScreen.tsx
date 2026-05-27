'use client';
import React, { memo, useState, useEffect, useRef, useCallback } from 'react';
import { ThemeColors } from '../theme/colors';
import { TOPICS } from '../theme/topics';
import { ScreenHeader } from './ScreenHeader';
import { ApiService } from '../api/api';
import s from './MicCheckScreen.module.css';

interface MicCheckScreenProps {
  onBack: () => void;
  colors: ThemeColors;
  selectedTopicTitle: string;
  onSelectTopic: (title: string) => void;
  onSuccess?: () => void;
}
interface TopicData {
  id?: string;
  title: string;
  desc: string;
  img: string | { src: string };
}
type MicStatus = 'idle' | 'requesting' | 'success' | 'error';

function useMic() {
  const [status, setStatus] = useState<MicStatus>('idle');
  const [volume, setVolume] = useState(0);
  const audioContextRef = useRef<AudioContext | null>(null);
  const animationRef = useRef<number | null>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const stop = useCallback(() => {
    if (animationRef.current !== null) cancelAnimationFrame(animationRef.current);
    if (audioContextRef.current && audioContextRef.current.state !== 'closed') {
      audioContextRef.current.close().catch(console.error);
    }
    if (streamRef.current) streamRef.current.getTracks().forEach(t => t.stop());
  }, []);

  const request = useCallback(async () => {
    setStatus('requesting');
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      streamRef.current = stream;

      const AudioCtx = window.AudioContext || (window as any).webkitAudioContext;
      const ctx = new AudioCtx();
      audioContextRef.current = ctx;

      const analyser = ctx.createAnalyser();
      analyser.fftSize = 256;
      ctx.createMediaStreamSource(stream).connect(analyser);

      const data = new Uint8Array(analyser.frequencyBinCount);
      const tick = () => {
        analyser.getByteFrequencyData(data);
        setVolume(data.reduce((sum, v) => sum + v, 0) / data.length);
        animationRef.current = requestAnimationFrame(tick);
      };
      tick();
      setStatus('success');
    } catch {
      setStatus('error');
      alert('Нужен доступ к микрофону');
    }
  }, []);

  useEffect(() => stop, [stop]);

  return { status, volume, request, stop };
}

const TopicItem = memo<{
  topic: TopicData;
  isSelected: boolean;
  colors: ThemeColors;
  onClick: () => void;
}>(({ topic, isSelected, colors, onClick }) => {
  const imgSrc = typeof topic.img === 'string' ? topic.img : topic.img.src;

  return (
    <div
      className={`${s.topicCard} ${isSelected ? s.topicCardActive : ''}`}
      style={{
        backgroundColor: colors.cardBg,
        outline: isSelected ? `3px solid ${colors.activeText}` : 'none'
      }}
      onClick={onClick}
    >
      <div className={s.imgBox}>
        <img src={imgSrc} className={s.img} alt="" />
        {isSelected && (
          <div className={s.badge} style={{ backgroundColor: colors.activeText }}>
            Выбрано
          </div>
        )}
      </div>
      <div className={s.info}>
        <span className={s.title} style={{ color: isSelected ? colors.activeText : colors.titleText }}>
          {topic.title}
        </span>
        <p className={s.desc} style={{ color: colors.mutedText }}>
          {topic.desc}
        </p>
      </div>
    </div>
  );
});

TopicItem.displayName = 'TopicItem';

export const MicCheckScreen: React.FC<MicCheckScreenProps> = ({
  onBack,
  colors,
  selectedTopicTitle,
  onSelectTopic,
  onSuccess,
}) => {
  const mic = useMic();
  const topicRefs = useRef<Record<string, HTMLDivElement | null>>({});
  const scrollAreaRef = useRef<HTMLDivElement | null>(null);

  const [topics, setTopics] = useState<TopicData[]>(TOPICS);

  useEffect(() => {
    async function loadTopics() {
      try {
        const data = await ApiService.getTopics();

        if (data.length > 0) {
          const mappedTopics: TopicData[] = data.map((topic) => ({
            id: topic.id,
            title: topic.title,
            desc: 'EGE Speaking Practice Topic',
            img: `/asserts/topics/${topic.id}.png`,
          }));

          setTopics(mappedTopics);
        }
      } catch (error) {
        console.error('Ошибка загрузки тем для MicCheckScreen:', error);
      }
    }

    loadTopics();
  }, []);

  useEffect(() => {
    if (!selectedTopicTitle) return;
    const timer = setTimeout(() => {
      const el = topicRefs.current[selectedTopicTitle];
      const container = scrollAreaRef.current;
      if (!el || !container) return;
      container.scrollTo({
        top: el.offsetTop - container.offsetHeight / 2 + el.offsetHeight / 2,
        behavior: 'smooth',
      });
    }, 300);
    return () => clearTimeout(timer);
  }, [selectedTopicTitle, topics]);

  const handleContinue = useCallback(() => {
    mic.stop();
    onSuccess?.();
  }, [mic, onSuccess]);

  const barWidth = mic.status === 'success' ? `${Math.min(mic.volume * 2.5, 100)}%` : '0%';

  return (
    <div className={s.page}>
      <ScreenHeader subtitle="Проверка оборудования" />

      <div className={s.layout}>
        <div className={s.mainZone}>
          <div className={s.sheet}>
            <div
              className={s.alertCard}
              style={{ backgroundColor: colors.cardBg, borderColor: colors.border }}
            >
              <p className={s.alertText} style={{ color: colors.titleText }}>
                Сейчас приложение запросит{' '}
                <span className={s.highlight} style={{ color: colors.activeText }}>
                  доступ к микрофону
                </span>
                .
                <br />
                Пожалуйста,{' '}
                <span className={s.highlight} style={{ color: colors.activeText }}>
                  разрешите
                </span>{' '}
                использование в появившемся окне браузера — это необходимо для записи
                устных ответов.
              </p>

              <div className={s.viz}>
                <div className={s.vizHeader}>
                  <span className={s.vizStatus} style={{ color: colors.titleText }}>
                    {mic.status === 'success'
                      ? 'Микрофон активен'
                      : 'Ожидание подключения...'}
                  </span>
                  {mic.status === 'success' && (
                    <span style={{ color: colors.activeText }}>Говорите!</span>
                  )}
                </div>
                <div className={s.track}>
                  <div
                    className={s.fill}
                    style={{
                      width: barWidth,
                      backgroundColor: colors.activeText,
                      boxShadow:
                        mic.volume > 10 ? `0 0 10px ${colors.activeText}88` : 'none',
                    }}
                  />
                </div>
              </div>

              <div className={s.actions}>
                <button
                  className={s.btn}
                  style={{ backgroundColor: colors.button }}
                  onClick={mic.status === 'success' ? handleContinue : mic.request}
                  disabled={mic.status === 'requesting'}
                >
                  {mic.status === 'requesting'
                    ? 'Ожидание...'
                    : mic.status === 'success'
                      ? 'Продолжить'
                      : 'Понятно'}
                </button>
              </div>
            </div>

            <button
              onClick={onBack}
              className={s.backBtn}
              style={{ color: colors.mutedText }}
            >
              ← Вернуться к выбору тем
            </button>
          </div>
        </div>

        <aside className={s.sidebar}>
          <h4 className={s.sidebarTitle} style={{ color: colors.titleText }}>
            Все темы задания 3. Interview:
          </h4>

          <div className={s.scrollContainer} ref={scrollAreaRef}>
            {topics.map((topic) => (
              <div
                key={topic.id || topic.title}
                ref={(el) => {
                  topicRefs.current[topic.title] = el;
                }}
              >
                <TopicItem
                  topic={topic}
                  isSelected={topic.title === selectedTopicTitle}
                  colors={colors}
                  onClick={() => onSelectTopic(topic.title)}
                />
              </div>
            ))}
          </div>
        </aside>
      </div>
    </div>
  );
};