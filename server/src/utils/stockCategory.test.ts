import { describe, it, expect } from 'vitest';
import {
  ACCEPTED_STOCK_CATEGORIES,
  summarizeTickerHolders,
  validateStockInput,
} from './stockCategory';

describe('stockCategory & validateStockInput', () => {
  it('valida cadastro mínimo com apenas Ticker e Tipo obrigatórios', () => {
    const res = validateStockInput({ ticker: '  petr4 ', category: 'acao' });
    expect(res.error).toBeUndefined();
    expect(res.data).toEqual({
      ticker: 'PETR4',
      name: 'PETR4',
      market: 'BR',
      category: 'ACAO',
      sector: null,
      segment: null,
    });
  });

  it('valida todos os tipos aceitos e campos opcionais setor, segmento, nome e mercado', () => {
    for (const category of ACCEPTED_STOCK_CATEGORIES) {
      const res = validateStockInput({
        ticker: 'HGLG11',
        category,
        sector: '  Logística ',
        segment: ' Galpões ',
        name: ' CSHG Logística ',
        market: 'br',
      });
      expect(res.error).toBeUndefined();
      expect(res.data).toEqual({
        ticker: 'HGLG11',
        name: 'CSHG Logística',
        market: 'BR',
        category,
        sector: 'Logística',
        segment: 'Galpões',
      });
    }
  });

  it('detecta mercado US para tickers americanos e aceita caracteres especiais válidos', () => {
    const res = validateStockInput({ ticker: 'brk.b', category: 'ACAO' });
    expect(res.error).toBeUndefined();
    expect(res.data?.ticker).toBe('BRK.B');
    expect(res.data?.market).toBe('US');

    const crypto = validateStockInput({ ticker: 'BTC-USD', category: 'CRIPTO' });
    expect(crypto.error).toBeUndefined();
    expect(crypto.data?.ticker).toBe('BTC-USD');
  });

  it('normaliza setor, segmento e nome em branco para null / fallback do ticker', () => {
    const res = validateStockInput({
      ticker: 'IVVB11',
      category: 'ETF',
      sector: '   ',
      segment: '',
      name: '   ',
    });
    expect(res.error).toBeUndefined();
    expect(res.data).toEqual({
      ticker: 'IVVB11',
      name: 'IVVB11',
      market: 'BR',
      category: 'ETF',
      sector: null,
      segment: null,
    });
  });

  it('rejeita entradas inválidas ou ausentes (casos de exceção)', () => {
    expect(validateStockInput(null).error).toBe('Ticker é obrigatório');
    expect(validateStockInput(undefined).error).toBe('Ticker é obrigatório');
    expect(validateStockInput({ ticker: '   ', category: 'ACAO' }).error).toBe('Ticker é obrigatório');
    expect(validateStockInput({ ticker: 'A'.repeat(21), category: 'ACAO' }).error).toContain('no máximo 20');
    expect(validateStockInput({ ticker: 'PETR 4', category: 'ACAO' }).error).toContain('Ticker inválido');
    expect(validateStockInput({ ticker: 'PETR4', category: '' }).error).toBe('Tipo do ativo é obrigatório');
    expect(validateStockInput({ ticker: 'PETR4', category: 'INVALIDO' }).error).toContain('Tipo inválido');
    expect(validateStockInput({ ticker: 'PETR4', category: 'ACAO', market: 'EU' }).error).toContain('Mercado inválido');
    expect(validateStockInput({ ticker: 'PETR4', category: 'ACAO', sector: 'X'.repeat(101) }).error).toContain('Setor');
    expect(validateStockInput({ ticker: 'PETR4', category: 'ACAO', segment: 'X'.repeat(101) }).error).toContain('Segmento');
    expect(validateStockInput({ ticker: 'PETR4', category: 'ACAO', name: 'X'.repeat(201) }).error).toContain('Nome');
  });
});

describe('summarizeTickerHolders', () => {
  it('calcula usuários com cotas líquidas positivas e total de cotas', () => {
    const summary = summarizeTickerHolders([
      { userId: 1, type: 'BUY', quantity: '100' },
      { userId: 1, type: 'SELL', quantity: '40' },
      { userId: 2, type: 'BUY', quantity: '25' },
      { userId: 3, type: 'BUY', quantity: '50' },
      { userId: 3, type: 'SELL', quantity: '50' },
    ]);

    expect(summary).toEqual({
      holdersCount: 2,
      totalShares: 85,
      transactionsCount: 5,
    });
  });

  it('retorna zeros quando não há movimentações ou todas as posições foram encerradas', () => {
    expect(summarizeTickerHolders([])).toEqual({
      holdersCount: 0,
      totalShares: 0,
      transactionsCount: 0,
    });

    expect(
      summarizeTickerHolders([
        { userId: 10, type: 'BUY', quantity: 10 },
        { userId: 10, type: 'SELL', quantity: 20 }, // proteção contra saldo negativo
        { userId: 11, type: 'BUY', quantity: 'invalid' },
      ]),
    ).toEqual({
      holdersCount: 0,
      totalShares: 0,
      transactionsCount: 3,
    });
  });
});
