'use client';
import React from 'react';
import { ThemeColors } from '../theme/colors';
import styles from './InterviewCard.module.css';

interface InterviewCardProps {
  title: string;
  img: string;
  desc: string;
  micIcon: string | { src: string };
  colors: ThemeColors;
  onClick?: () => void;
}

export const InterviewCard: React.FC<InterviewCardProps> = ({
  title,
  img,
  desc,
  micIcon,
  colors,
  onClick,
}) => {
  const micSrc = typeof micIcon === 'string' ? micIcon : micIcon.src;

  return (
    <div className={styles.card} onClick={onClick}>
      <div className={styles.imageContainer}>
        <img src={img} alt={title} className={styles.image} loading="lazy" />
      </div>

      <div
        className={styles.contentWrapper}
        style={{ backgroundColor: colors.headerBg }}
      >
        <div className={styles.whiteSheet}>
          <div className={styles.titleRow}>
            <h3 className={styles.title}>{title}</h3>
            <div className={styles.micContainer}>
              <img src={micSrc} alt="Микрофон" className={styles.micIcon} />
            </div>
          </div>
          <p className={styles.description}>{desc}</p>
        </div>
      </div>
    </div>
  );
};