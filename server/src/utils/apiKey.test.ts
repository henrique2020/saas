import { describe, it, expect } from 'vitest';
import { hashApiKey, generateApiKey, getSixMonthsFromNow } from './apiKey';

describe('apiKey utils', () => {
  it('gerar hash SHA-256 determinístico', () => {
    const rawKey = 'sk_live_1234567890abcdef';
    const hash1 = hashApiKey(rawKey);
    const hash2 = hashApiKey(rawKey);

    expect(hash1).toBe(hash2);
    expect(hash1).toHaveLength(64);
  });

  it('calcular data de 6 meses no futuro', () => {
    const now = new Date();
    const future = getSixMonthsFromNow();

    const diffDays = Math.round((future.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
    expect(diffDays).toBeGreaterThanOrEqual(180);
    expect(diffDays).toBeLessThanOrEqual(184);
  });

  it('gerar chave de API com prefixo, hash e expiração de 6 meses', () => {
    const { rawKey, keyHash, keyPrefix, expiresAt } = generateApiKey();

    expect(rawKey.startsWith('sk_live_')).toBe(true);
    expect(keyPrefix).toBe(rawKey.substring(0, 12));
    expect(keyHash).toBe(hashApiKey(rawKey));

    const now = new Date();
    const diffDays = Math.round((expiresAt.getTime() - now.getTime()) / (1000 * 60 * 60 * 24));
    expect(diffDays).toBeGreaterThanOrEqual(180);
    expect(diffDays).toBeLessThanOrEqual(184);
  });
});
