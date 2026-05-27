import React from 'react';
import styles from './ScreenHeader.module.css';

interface ScreenHeaderProps {
  subtitle: string;
  subtitleColor?: string;
}

export const ScreenHeader: React.FC<ScreenHeaderProps> = ({
  subtitle,
  subtitleColor,
}) => {
  return (
    <div className={styles.topContent}>
      <div style={{ flex: 1 }}>
        <h1 className={styles.h1}>
          ЕГЭ; <span style={{ whiteSpace: 'nowrap' }}>Задание 3.</span> Interview
        </h1>
        <p
          className={styles.subtitle}
          data-custom-color={!!subtitleColor}
          style={subtitleColor
            ? { '--subtitle-color': subtitleColor } as React.CSSProperties
            : undefined
          }
        >
          {subtitle}
        </p>
      </div>
    </div>
  );
};

export const whiteSheetStyle: React.CSSProperties = {
  backgroundColor: '#F1F8FF',
  borderRadius: '24px',
  padding: '40px',
  boxShadow: '0 10px 30px rgba(0,0,0,0.04)',
  margin: 0,
  flex: 1,
  display: 'flex',
  flexDirection: 'column',
};