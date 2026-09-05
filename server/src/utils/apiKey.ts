import crypto from 'crypto';

/**
 * Gera o hash SHA-256 da chave de API em texto puro para armazenamento seguro.
 * @param rawKey Chave de API em texto puro (ex: sk_live_...)
 * @returns Hash hexadecimal SHA-256
 */
export function hashApiKey(rawKey: string): string {
  return crypto.createHash('sha256').update(rawKey).digest('hex');
}

/**
 * Retorna a data exata de expiração calculada para 6 meses a partir do momento atual.
 * @returns Data de expiração (Date)
 */
export function getSixMonthsFromNow(): Date {
  const d = new Date();
  d.setMonth(d.getMonth() + 6);
  return d;
}

/**
 * Gera um novo par de chave de API contendo a chave bruta em texto plano,
 * seu prefixo de identificação visual, o hash SHA-256 e a data de expiração de 6 meses.
 * @returns Objeto com rawKey, keyHash, keyPrefix e expiresAt
 */
export function generateApiKey(): {
  rawKey: string;
  keyHash: string;
  keyPrefix: string;
  expiresAt: Date;
} {
  const randomBytes = crypto.randomBytes(24).toString('hex');
  const rawKey = `sk_live_${randomBytes}`;
  const keyPrefix = rawKey.substring(0, 12);
  const keyHash = hashApiKey(rawKey);
  const expiresAt = getSixMonthsFromNow();

  return {
    rawKey,
    keyHash,
    keyPrefix,
    expiresAt,
  };
}
