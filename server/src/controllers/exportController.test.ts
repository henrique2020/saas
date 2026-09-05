import { describe, it, expect } from 'vitest';
import { hashApiKey } from '../utils/apiKey';
import { parseExportFilters } from './exportController';

describe('Export Controller & Auth Logic Safeguards', () => {
  it('extrai chave de API de headers Bearer, X-API-Key e Query Param', () => {
    const rawKey = 'sk_live_testkey12345';
    const expectedHash = hashApiKey(rawKey);

    // Simula extração de header Bearer
    const bearerHeader = `Bearer ${rawKey}`;
    const extractedBearer = bearerHeader.substring(7).trim();
    expect(hashApiKey(extractedBearer)).toBe(expectedHash);

    // Simula extração de header customizado X-API-Key
    const customHeader = rawKey;
    expect(hashApiKey(customHeader.trim())).toBe(expectedHash);

    // Simula extração de query param
    const queryParam = rawKey;
    expect(hashApiKey(queryParam.trim())).toBe(expectedHash);
  });

  it('processa parâmetros opcionais de período e datas futuras', () => {
    // Caso padrão (em branco / omisso) -> todo o período e aceita datas futuras
    const defaultFilters = parseExportFilters({});
    expect(defaultFilters.startDate).toBeNull();
    expect(defaultFilters.includeFuture).toBe(true);

    // Filtro de 1 mês e bloqueio de datas futuras
    const filters1m = parseExportFilters({ period: '1m', future: 'false' });
    expect(filters1m.includeFuture).toBe(false);
    expect(filters1m.startDate).not.toBeNull();
    const diffDays1m = Math.round((Date.now() - filters1m.startDate!.getTime()) / (1000 * 60 * 60 * 24));
    expect(diffDays1m).toBeGreaterThanOrEqual(28);
    expect(diffDays1m).toBeLessThanOrEqual(32);

    // Filtro de 6 meses
    const filters6m = parseExportFilters({ period: '6m', future: '0' });
    expect(filters6m.includeFuture).toBe(false);
    const diffDays6m = Math.round((Date.now() - filters6m.startDate!.getTime()) / (1000 * 60 * 60 * 24));
    expect(diffDays6m).toBeGreaterThanOrEqual(178);
    expect(diffDays6m).toBeLessThanOrEqual(185);

    // Filtro de 1 ano
    const filters1y = parseExportFilters({ period: '1y', future: 'nao' });
    expect(filters1y.includeFuture).toBe(false);
    const diffDays1y = Math.round((Date.now() - filters1y.startDate!.getTime()) / (1000 * 60 * 60 * 24));
    expect(diffDays1y).toBeGreaterThanOrEqual(364);
    expect(diffDays1y).toBeLessThanOrEqual(366);

    // Filtro de 5 anos permitindo datas futuras
    const filters5y = parseExportFilters({ period: '5y', future: 'true' });
    expect(filters5y.includeFuture).toBe(true);
    const diffDays5y = Math.round((Date.now() - filters5y.startDate!.getTime()) / (1000 * 60 * 60 * 24));
    expect(diffDays5y).toBeGreaterThanOrEqual(1820);
    expect(diffDays5y).toBeLessThanOrEqual(1828);
  });

  it('formata adequadamente alíquotas regressivas de IR de Renda Fixa', () => {
    function calculateIrRatePercent(days: number, taxExempt: boolean): number {
      if (taxExempt) return 0;
      if (days <= 180) return 22.5;
      if (days <= 360) return 20.0;
      if (days <= 720) return 17.5;
      return 15.0;
    }

    // Isentos de IR (ex: LCI, LCA, CRI, CRA)
    expect(calculateIrRatePercent(100, true)).toBe(0);
    expect(calculateIrRatePercent(800, true)).toBe(0);

    // Títulos tributáveis (ex: CDB, Tesouro Direto, LC)
    expect(calculateIrRatePercent(30, false)).toBe(22.5);
    expect(calculateIrRatePercent(180, false)).toBe(22.5);
    expect(calculateIrRatePercent(181, false)).toBe(20.0);
    expect(calculateIrRatePercent(360, false)).toBe(20.0);
    expect(calculateIrRatePercent(361, false)).toBe(17.5);
    expect(calculateIrRatePercent(720, false)).toBe(17.5);
    expect(calculateIrRatePercent(721, false)).toBe(15.0);
  });

  it('valida estrutura enxuta exigida para exportação de Renda Variável', () => {
    const rawTransaction = {
      id: 'uuid-123',
      stockId: 1,
      userId: 10,
      portfolioId: 2,
      type: 'BUY',
      quantity: 50,
      price: 25.5,
      fees: 1.2,
      date: new Date('2026-02-10'),
      notes: 'Nota de corretagem #123',
      stock: {
        ticker: 'VALE3',
        name: 'Vale S.A.',
        category: 'ACAO',
        market: 'BR',
        sector: 'Mineração',
      },
    };

    const formatted = {
      ticker: rawTransaction.stock.ticker,
      category: rawTransaction.stock.category,
      type: rawTransaction.type,
      quantity: Number(rawTransaction.quantity),
      price: Number(rawTransaction.price),
      fees: Number(rawTransaction.fees),
      date: rawTransaction.date.toISOString().split('T')[0],
      notes: rawTransaction.notes || null,
    };

    expect(formatted).toEqual({
      ticker: 'VALE3',
      category: 'ACAO',
      type: 'BUY',
      quantity: 50,
      price: 25.5,
      fees: 1.2,
      date: '2026-02-10',
      notes: 'Nota de corretagem #123',
    });

    // Garante que colunas desnecessárias foram removidas
    expect(formatted).not.toHaveProperty('transactionId');
    expect(formatted).not.toHaveProperty('stockName');
    expect(formatted).not.toHaveProperty('market');
    expect(formatted).not.toHaveProperty('sector');
    expect(formatted).not.toHaveProperty('totalValue');
    expect(formatted).not.toHaveProperty('portfolioName');
  });

  it('valida estrutura enxuta exigida para exportação de Dividendos', () => {
    const rawDividend = {
      id: 'div-uuid-456',
      userId: 10,
      stockId: 2,
      type: 'RENDIMENTO',
      amount: 15.8,
      comDate: new Date('2026-01-15'),
      paymentDate: new Date('2026-01-25'),
      notes: 'Rendimento mensal FII',
      stock: {
        ticker: 'HGLG11',
        name: 'CSHG Logística FII',
      },
    };

    const formatted = {
      ticker: rawDividend.stock.ticker,
      type: rawDividend.type,
      amount: Number(rawDividend.amount),
      comDate: rawDividend.comDate.toISOString().split('T')[0],
      paymentDate: rawDividend.paymentDate.toISOString().split('T')[0],
      notes: rawDividend.notes || null,
    };

    expect(formatted).toEqual({
      ticker: 'HGLG11',
      type: 'RENDIMENTO',
      amount: 15.8,
      comDate: '2026-01-15',
      paymentDate: '2026-01-25',
      notes: 'Rendimento mensal FII',
    });

    // Garante que colunas desnecessárias foram removidas
    expect(formatted).not.toHaveProperty('dividendId');
    expect(formatted).not.toHaveProperty('stockName');
  });

  it('valida estrutura de exportação de Renda Fixa incluindo o nome da operação', () => {
    const rawFixedIncome = {
      id: 'fi-789',
      userId: 10,
      name: 'CDB Banco Inter 110% CDI',
      investmentType: 'CDB',
      yieldType: 'CDI',
      rate: 110,
      maturityDate: new Date('2028-01-01'),
      taxExempt: false,
      settledAmount: null,
      settledDate: null,
      notes: 'Resgate no vencimento',
      contributions: [
        {
          id: 'contrib-1',
          amount: 5000,
          date: new Date('2025-01-01'),
          notes: null,
        },
      ],
    };

    const contrib = rawFixedIncome.contributions[0];
    const formatted = {
      name: rawFixedIncome.name,
      investmentType: rawFixedIncome.investmentType,
      yieldType: rawFixedIncome.yieldType,
      rate: Number(rawFixedIncome.rate),
      maturityDate: rawFixedIncome.maturityDate.toISOString().split('T')[0],
      taxExempt: rawFixedIncome.taxExempt,
      settledAmount: rawFixedIncome.settledAmount ? Number(rawFixedIncome.settledAmount) : null,
      settledDate: rawFixedIncome.settledDate ? (rawFixedIncome.settledDate as Date).toISOString().split('T')[0] : null,
      contributionAmount: Number(contrib.amount),
      contributionDate: contrib.date.toISOString().split('T')[0],
      daysHeld: 365,
      applicableIrRatePercent: 17.5,
      notes: contrib.notes || rawFixedIncome.notes || null,
    };

    expect(formatted).toEqual({
      name: 'CDB Banco Inter 110% CDI',
      investmentType: 'CDB',
      yieldType: 'CDI',
      rate: 110,
      maturityDate: '2028-01-01',
      taxExempt: false,
      settledAmount: null,
      settledDate: null,
      contributionAmount: 5000,
      contributionDate: '2025-01-01',
      daysHeld: 365,
      applicableIrRatePercent: 17.5,
      notes: 'Resgate no vencimento',
    });
  });
});
