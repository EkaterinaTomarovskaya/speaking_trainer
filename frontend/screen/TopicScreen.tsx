'use client';
import React from 'react';
import { InterviewCard } from '../components/InterviewCard';
import { SearchSection } from '../components/SearchSection';
import { ThemeColors } from '../theme/colors';
import styles from './TopicScreen.module.css'; // Импорт нового файла стилей

interface TopicsScreenProps {
  filteredTopics: { title: string; img: string; desc: string }[];
  searchQuery: string;
  onSearchChange: (val: string) => void;
  onCardClick: (title: string) => void;
  colors: ThemeColors;
  isMobile: boolean;
  columns: number;
}

export const TopicsScreen: React.FC<TopicsScreenProps> = ({
  filteredTopics,
  searchQuery,
  onSearchChange,
  onCardClick,
  colors,
  isMobile,
  columns,
}) => {
  return (
    <>
      <div className={styles.topContent} data-mobile={isMobile}>
        <div style={{ flex: 1, minWidth: 0 }}>
          <h1 className={styles.h1} data-mobile={isMobile}>
            ЕГЭ; <span style={{ whiteSpace: 'nowrap' }}>Задание 3.</span> Interview
          </h1>
          <p className={styles.subtitle} data-mobile={isMobile}>Выберите тему</p>
        </div>

        <SearchSection
          colors={colors}
          value={searchQuery}
          onChange={onSearchChange}
        />
      </div>

      <section className={styles.whiteSheet} data-mobile={isMobile}>
        <div 
          className={styles.cardGrid} 
          data-mobile={isMobile}
          style={{ '--columns': columns } as React.CSSProperties} // Динамически передаем columns
        >
          {filteredTopics.length > 0 ? (
            filteredTopics.map((item) => (
              <InterviewCard
                key={item.title}
                title={item.title}
                img={item.img}
                desc={item.desc}
                micIcon="/asserts/Microfon.png"
                colors={colors}
                onClick={() => onCardClick(item.title)}
              />
            ))
          ) : (
            <div className={styles.empty}>
              Ничего не найдено по вашему запросу
            </div>
          )}
        </div>
      </section>
    </>
  );
};