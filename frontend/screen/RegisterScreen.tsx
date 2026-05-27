'use client';

import React, { useState } from 'react';
import { ThemeColors } from '../theme/colors';
import { whiteSheetStyle } from './ScreenHeader';
import s from './RegisterScreen.module.css';
import { ApiService } from '../api/api';

interface RegisterScreenProps {
  colors: ThemeColors;
  onRegisterSuccess: () => void;
  onNavigateToLogin: () => void;
}

export const RegisterScreen: React.FC<RegisterScreenProps> = ({
  colors,
  onRegisterSuccess,
  onNavigateToLogin,
}) => {
  const [login, setLogin] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [loading, setLoading] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
  e.preventDefault();
  if (!login || !password || !confirmPassword) return;

  if (password !== confirmPassword) {
    alert('Пароли не совпадают!');
    return;
  }

  try {
    setLoading(true);
    await ApiService.register({
      username: login,
      password,
      confirm_password: confirmPassword,
    });

    onRegisterSuccess();
  } catch (err: any) {
    alert(err.message || 'Не удалось зарегистрироваться');
  } finally {
    setLoading(false);
  }
};

  return (
    <div style={whiteSheetStyle}>
      <div className={s.container}>
        <div className={s.authCard}>
          <div className={s.logoIcon}>:)</div>
          
          <h2 className={s.title}>Регистрация</h2>

          <form className={s.form} onSubmit={handleSubmit}>
            <div className={s.inputGroup}>
              <label className={s.label}>Логин *</label>
              <input
                type="text"
                placeholder="login"
                value={login}
                onChange={(e) => setLogin(e.target.value)}
                className={s.input}
                disabled={loading}
                required
              />
            </div>

            <div className={s.inputGroup}>
              <label className={s.label}>Пароль *</label>
              <input
                type="password"
                placeholder="******"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                className={s.input}
                disabled={loading}
                required
              />
            </div>

            <div className={s.inputGroup}>
              <label className={s.label}>Подтвердите пароль *</label>
              <input
                type="password"
                placeholder="******"
                value={confirmPassword}
                onChange={(e) => setConfirmPassword(e.target.value)}
                className={s.input}
                disabled={loading}
                required
              />
            </div>

            <button
              type="submit"
              className={s.submitBtn}
              style={{ backgroundColor: colors.button || '#3b82f6' }}
              disabled={loading}
            >
              {loading ? 'Регистрация...' : 'Зарегистрироваться'}
            </button>
          </form>

          <p className={s.hintText}>Уже есть аккаунт?</p>

          <button 
            type="button" 
            className={s.secondaryBtn}
            style={{ 
              borderColor: colors.button || '#3b82f6',
              color: colors.button || '#3b82f6' 
            }}
            onClick={onNavigateToLogin}
            disabled={loading}
          >
            Войти
          </button>
        </div>
      </div>
    </div>
  );
};