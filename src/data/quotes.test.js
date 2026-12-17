import { describe, expect, it } from 'vitest';
import quotes from './quotes.json';
import { EN } from '../i18n/messages.en';

describe('мотивационные цитаты', () => {
  it('содержат 150 уникальных текстов', () => {
    expect(quotes).toHaveLength(150);
    expect(new Set(quotes.map((quote) => quote.text)).size).toBe(150);
  });

  it('включают фразу пользователя без исправления ошибок', () => {
    expect(quotes.some((quote) => quote.text === 'мы лиш рождены равными но дальше все зависит от нас')).toBe(true);
  });

  it('имеют английский перевод для каждой цитаты', () => {
    const missing = quotes.filter(({ text }) => !(text in EN));
    expect(missing).toEqual([]);
  });
});
