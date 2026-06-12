'use client';
import React, { memo, useState, useEffect, useRef, useCallback } from 'react';
import { ThemeColors } from '../theme/colors';
import { TOPICS } from '../theme/topics';
import { ScreenHeader } from './ScreenHeader';
import { ApiService } from '../api/api';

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
   /* Карточка темы в сайдбаре */
   <div
     onClick={onClick}
     style={{
       backgroundColor: colors.cardBg,
       outline: isSelected ? `3px solid ${colors.activeText}` : 'none',
       borderRadius: 20,
       display: 'flex',
       flexDirection: 'column',
       cursor: 'pointer',
       position: 'relative',
       boxShadow: isSelected
         ? '0 12px 24px rgba(0,0,0,0.15)'
         : '0 4px 12px rgba(0,0,0,0.08)',
       transform: isSelected ? 'scale(1.02)' : undefined,
       zIndex: isSelected ? 2 : undefined,
       opacity: isSelected ? 1 : 0.85,
       marginBottom: 40,
       transition: 'all 0.4s cubic-bezier(0.175, 0.885, 0.32, 1.275)',
     }}
     onMouseEnter={e => {
       const el = e.currentTarget as HTMLDivElement;
       el.style.boxShadow = '0 8px 20px rgba(0,0,0,0.12)';
       el.style.transform = 'scale(1.02)';
       el.style.opacity = '1';
     }}
     onMouseLeave={e => {
       const el = e.currentTarget as HTMLDivElement;
       el.style.boxShadow = isSelected ? '0 12px 24px rgba(0,0,0,0.15)' : '0 4px 12px rgba(0,0,0,0.08)';
       el.style.transform = isSelected ? 'scale(1.02)' : 'none';
       el.style.opacity = isSelected ? '1' : '0.85';
     }}
   >
     {/* Картинка */}
     <div style={{ 
      width: '100%',
       height: 180, 
       position: 'relative', 
       overflow: 'hidden', 
       borderRadius: '20px 20px 0 0' 
       }}>
       <img src={imgSrc} alt="" style={{ 
        width: '100%', 
        height: '100%', 
        objectFit: 'cover' 
        }} />
       {isSelected && (
         <div style={{
           position: 'absolute', 
           top: 12, 
           right: 12,
           backgroundColor: colors.activeText,
           color: 'white',
          padding: '6px 12px',
           borderRadius: 20, 
           fontSize: 12, 
           fontWeight: 600,
         }}>
           Выбрано
         </div>
       )}
     </div>

     {/* Текст карточки */}
     <div style={{ padding: 20 }}>
       <span style={{ 
        fontSize: 18, 
        fontWeight: 700, 
        display: 'block', 
        marginBottom: 8, 
        color: isSelected ? colors.activeText : colors.titleText }
        }>
         {topic.title}
       </span>
       <p style={{ 
        fontSize: 14, 
        lineHeight: 1.5, 
        margin: 0, 
        color: colors.mutedText 
        }}>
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
         setTopics(data.map((topic) => ({
           id: topic.id,
           title: topic.title,
           desc: 'EGE Speaking Practice Topic',
           img: `/asserts/${topic.title}.jpg`,
         })));

       }
     } catch (error) {
       console.error('Ошибка загрузки тем', error);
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
   /* Обёртка страницы */
   <div className="flex flex-col w-full">
     <ScreenHeader subtitle="Проверка оборудования" />


     {/* левая зона + сайдбар */}
     <div className="flex gap-10 w-full max-[1100px]:flex-col">


       {/* Левая зона */}
       <div className="flex-1 min-w-0 flex flex-col">


         <div
           className="rounded-[24px] p-10 flex-1 flex flex-col"
           style={{ 
            backgroundColor: '#f1f8ff', 
            boxShadow: '0 10px 30px rgba(0,0,0,0.04)' 
          }}
         >
           {/* Карточка проверки микрофона */}
           <div
             className="rounded-[12px] flex flex-col gap-5"
             style={{
               backgroundColor: colors.cardBg,
               padding: '24px 32px',
               boxShadow: '0 4px 20px rgba(0,0,0,0.08)',
               marginTop: 20,
               marginLeft: 20,    
              marginRight: 20,
             }}
           >
             {/* Текст про доступ к микрофону */}
             <p className="m-0" style={{ 
              fontSize: 23, 
              lineHeight: 1.5, 
              color: colors.titleText 
              }}>
               Сейчас приложение запросит{' '}
               <span className="font-semibold" style={{ color: colors.activeText }}>
                 доступ к микрофону
               </span>
               .<br />
               Пожалуйста,{' '}
               <span className="font-semibold" style={{ color: colors.activeText }}>
                 разрешите
               </span>{' '}
               использование в появившемся окне браузера — это необходимо для записи
               устных ответов.
             </p>


             {/* Индикатор громкости */}
             <div style={{
              marginTop: 5, 
              padding: 16, 
              }}>
               <div className="flex justify-between mb-2" style={{ fontSize: 13 }}>
                 <span className="font-semibold" style={{ color: colors.titleText }}>
                   {mic.status === 'success'
                      ? 'Микрофон активен'
                      : 'Ожидание подключения...'}
                 </span>
                 {mic.status === 'success' && (
                   <span style={{ color: colors.activeText }}>Говорите!</span>
                 )}
               </div>
               {/* Полоска громкости */}
               <div style={{ 
                width: '100%', 
                height: 10, 
                backgroundColor: '#e2e8f0', 
                borderRadius: 5, overflow: 'hidden'
                }}>
                 <div
                   style={{
                     height: '100%',
                     width: barWidth,
                     transition: 'width 0.05s linear',
                     backgroundColor: colors.activeText,
                     boxShadow:
                        mic.volume > 10 ? `0 0 10px ${colors.activeText}88` : 'none',
                   }}
                 />
               </div>
             </div>

             {/* Кнопка действия */}
             <div className="flex justify-end" style={{ marginTop: 15 }}>
               <button
                 style={{ 
                  backgroundColor: colors.button, 
                  color: 'white', 
                  border: 'none', 
                  borderRadius: 8, 
                  padding: '10px 28px', 
                  fontSize: 16, 
                  fontWeight: 600, 
                  cursor: 'pointer' 
                }}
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

           {/* Кнопка назад */}
           <button
             onClick={onBack}
             style={{ 
              background: 'none', 
              border: 'none', 
              marginTop: 40, 
              cursor: 'pointer', 
              fontSize: 16, 
              width: 'fit-content', 
              color: colors.mutedText 
            }}
           >
             ← Вернуться к выбору тем
           </button>
         </div>
       </div>

       {/* Боковая панель со списком тем */}
       <aside className="w-[500px] shrink-0 sticky top-0 -mt-[135px] h-[calc(100vh-90px)] overflow-hidden flex flex-col pb-5 max-[1100px]:w-full max-[1100px]:static max-[1100px]:mt-0 max-[1100px]:h-auto">
         <h4
           className="m-0 mb-[15px] pl-[10px]"
           style={{ 
            fontSize: 22, 
            fontWeight: 700, 
            color: colors.titleText 
          }}
         >
           Все темы задания 3. Interview:
         </h4>

         {/* Скролл-контейнер карточек тем */}
         <div
           ref={scrollAreaRef}
           className="flex flex-col overflow-y-auto flex-1"
           style={{ padding: '15px 20px 40px 15px' }}
         >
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