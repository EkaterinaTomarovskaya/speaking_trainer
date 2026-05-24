'use client';

import React, { memo } from 'react';
import { ThemeColors } from '../theme/colors';
import s from './SearchSection.module.css';

interface SearchSectionProps {
  colors: ThemeColors;
  value: string;
  onChange: (val: string) => void;
}

const SearchSectionComponent: React.FC<SearchSectionProps> = ({ colors, value, onChange }) => {
  return (
    <div className={s.container}>
      <input 
        type="text" 
        placeholder="Поиск по темам..." 
        value={value || ''} 
        onChange={(e) => onChange(e.target.value)}
        className={s.input}
        style={{ border: `1px solid ${colors.headerBg}` }} 
      />
      <div 
        className={s.iconBox}
        style={{ 
          backgroundColor: colors.headerBg, 
          border: `1px solid ${colors.headerBg}` 
        }}
      >
        <SearchIcon size={26} color="white" />
      </div>
    </div>
  );
};

export const SearchSection = memo(SearchSectionComponent);

SearchSection.displayName = 'SearchSection';

const SearchIcon: React.FC<{ size?: number; color?: string }> = ({ size = 24, color = "currentColor" }) => (
  <svg width={size} height={size} viewBox="0 0 24 24" fill="none" xmlns="http://www.w3.org/2000/svg">
    <circle cx="11" cy="11" r="8" stroke={color} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
    <path d="M21 21L16.65 16.65" stroke={color} strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
  </svg>
);