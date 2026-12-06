import { detectMarket } from '../services/marketData';

/** Tipos de ativo aceitos pelo portal no cadastro de tickers. */
export const ACCEPTED_STOCK_CATEGORIES = [
  'ACAO',
  'FII',
  'ETF',
  'BDR',
  'REIT',
  'CRIPTO',
  'OUTRO',
] as const;

export type StockCategory = (typeof ACCEPTED_STOCK_CATEGORIES)[number];

/** Mercados aceitos para consulta de cotações. */
export const ACCEPTED_MARKETS = ['BR', 'US'] as const;
export type StockMarket = (typeof ACCEPTED_MARKETS)[number];

/** Dados normalizados e validados para criação ou edição de um ticker aceito. */
export interface ValidatedStockData {
  ticker: string;
  name: string;
  market: StockMarket;
  category: StockCategory;
  sector: string | null;
  segment: string | null;
}

/** Resumo de usuários com posição em um ticker específico. */
export interface TickerHoldersSummary {
  holdersCount: number;
  totalShares: number;
  transactionsCount: number;
}

function normalizeOptionalField(value: unknown, maxLength: number): { value: string | null; tooLong: boolean } {
  if (value === undefined || value === null) return { value: null, tooLong: false };
  const trimmed = String(value).trim();
  if (!trimmed) return { value: null, tooLong: false };
  if (trimmed.length > maxLength) return { value: trimmed, tooLong: true };
  return { value: trimmed, tooLong: false };
}

/**
 * Valida e normaliza os campos de entrada para cadastro/edição de um ticker aceito.
 * Exige `ticker` e `category` válidos; `sector`, `segment`, `name` e `market` são opcionais.
 */
export function validateStockInput(body: Record<string, unknown> | null | undefined): {
  error?: string;
  data?: ValidatedStockData;
} {
  const ticker = String(body?.ticker ?? '').trim().toUpperCase();
  if (!ticker) {
    return { error: 'Ticker é obrigatório' };
  }
  if (ticker.length > 20) {
    return { error: 'Ticker deve ter no máximo 20 caracteres' };
  }
  if (!/^[A-Z0-9._-]+$/.test(ticker)) {
    return { error: 'Ticker inválido. Use apenas letras, números, ".", "_" ou "-"' };
  }

  const rawCategory = String(body?.category ?? '').trim().toUpperCase();
  if (!rawCategory) {
    return { error: 'Tipo do ativo é obrigatório' };
  }
  if (!ACCEPTED_STOCK_CATEGORIES.includes(rawCategory as StockCategory)) {
    return { error: `Tipo inválido. Use: ${ACCEPTED_STOCK_CATEGORIES.join(', ')}` };
  }
  const category = rawCategory as StockCategory;

  const rawMarket = body?.market !== undefined && body?.market !== null ? String(body.market).trim().toUpperCase() : '';
  let market: StockMarket;
  if (rawMarket) {
    if (!ACCEPTED_MARKETS.includes(rawMarket as StockMarket)) {
      return { error: `Mercado inválido. Use: ${ACCEPTED_MARKETS.join(', ')}` };
    }
    market = rawMarket as StockMarket;
  } else {
    market = detectMarket(ticker);
  }

  const nameRes = normalizeOptionalField(body?.name, 200);
  if (nameRes.tooLong) {
    return { error: 'Nome deve ter no máximo 200 caracteres' };
  }

  const sectorRes = normalizeOptionalField(body?.sector, 100);
  if (sectorRes.tooLong) {
    return { error: 'Setor deve ter no máximo 100 caracteres' };
  }

  const segmentRes = normalizeOptionalField(body?.segment, 100);
  if (segmentRes.tooLong) {
    return { error: 'Segmento deve ter no máximo 100 caracteres' };
  }

  return {
    data: {
      ticker,
      name: nameRes.value || ticker,
      market,
      category,
      sector: sectorRes.value,
      segment: segmentRes.value,
    },
  };
}

/**
 * Calcula quantos usuários possuem cotas líquidas positivas (> 0) de um ticker
 * a partir da lista de transações desse ativo.
 */
export function summarizeTickerHolders(
  transactions: Array<{ userId: number; type: string; quantity: unknown }>,
): TickerHoldersSummary {
  const balances = new Map<number, number>();

  for (const tx of transactions) {
    const qty = Number(tx.quantity);
    if (!Number.isFinite(qty) || qty <= 0) continue;

    const current = balances.get(tx.userId) ?? 0;
    if (tx.type === 'BUY') {
      balances.set(tx.userId, current + qty);
    } else if (tx.type === 'SELL') {
      balances.set(tx.userId, Math.max(0, current - qty));
    }
  }

  let holdersCount = 0;
  let totalShares = 0;

  for (const balance of balances.values()) {
    if (balance > 0) {
      holdersCount++;
      totalShares += balance;
    }
  }

  return {
    holdersCount,
    totalShares,
    transactionsCount: transactions.length,
  };
}
