import { describe, it, expect, vi, beforeEach } from 'vitest';
import type { Response } from 'express';
import type { AuthRequest } from '../middleware/auth';

const mockPrisma = vi.hoisted(() => ({
  stock: {
    findMany: vi.fn(),
    findUnique: vi.fn(),
    findFirst: vi.fn(),
    create: vi.fn(),
    update: vi.fn(),
    delete: vi.fn(),
  },
  transaction: {
    findMany: vi.fn(),
    create: vi.fn(),
    deleteMany: vi.fn(),
  },
  portfolio: {
    findFirst: vi.fn(),
  },
  stockPrice: {
    deleteMany: vi.fn(),
  },
  stockDividend: {
    deleteMany: vi.fn(),
  },
  userDividend: {
    deleteMany: vi.fn(),
  },
  $transaction: vi.fn(),
}));

vi.mock('../lib/prisma', () => ({
  default: mockPrisma,
}));

vi.mock('../utils/auditLog', () => ({
  logAudit: vi.fn().mockResolvedValue(undefined),
}));

import {
  listAdminStocks,
  createAdminStock,
  updateAdminStock,
  deleteAdminStock,
} from './stockController';
import { createTransaction, importTransactionsCsv } from './transactionController';
import { createManualUserDividend, createStockDividend } from './dividendController';

function createMockRes() {
  const res: Partial<Response> = {};
  res.status = vi.fn().mockReturnValue(res);
  res.json = vi.fn().mockReturnValue(res);
  res.send = vi.fn().mockReturnValue(res);
  return res as Response;
}

describe('Admin Tickers Controller (stockController)', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    mockPrisma.$transaction.mockImplementation(async (cb: (tx: typeof mockPrisma) => unknown) => cb(mockPrisma));
  });

  it('bloqueia acesso a rotas admin para usuários não-ADMIN (HTTP 403)', async () => {
    const userReq = { userId: 2, userRole: 'USER', body: {}, params: {}, query: {} } as unknown as AuthRequest;

    for (const handler of [listAdminStocks, createAdminStock, updateAdminStock, deleteAdminStock]) {
      const res = createMockRes();
      await handler(userReq, res);
      expect(res.status).toHaveBeenCalledWith(403);
    }
  });

  it('lista tickers com contagem de usuários detentores de cotas', async () => {
    mockPrisma.stock.findMany.mockResolvedValue([
      { id: 1, ticker: 'PETR4', name: 'Petrobras', market: 'BR', category: 'ACAO', sector: 'Energia', segment: 'Petróleo' },
      { id: 2, ticker: 'HGLG11', name: 'HGLG11', market: 'BR', category: 'FII', sector: null, segment: null },
    ]);
    mockPrisma.transaction.findMany.mockResolvedValue([
      { stockId: 1, userId: 10, type: 'BUY', quantity: '100' },
      { stockId: 1, userId: 11, type: 'BUY', quantity: '50' },
      { stockId: 1, userId: 11, type: 'SELL', quantity: '50' },
    ]);

    const req = { userId: 1, userRole: 'ADMIN' } as AuthRequest;
    const res = createMockRes();
    await listAdminStocks(req, res);

    expect(res.json).toHaveBeenCalledWith([
      expect.objectContaining({ ticker: 'PETR4', holdersCount: 1, totalShares: 100, transactionsCount: 3 }),
      expect.objectContaining({ ticker: 'HGLG11', holdersCount: 0, totalShares: 0, transactionsCount: 0 }),
    ]);
  });

  it('adiciona um novo ticker aceito com campos obrigatórios e opcionais', async () => {
    mockPrisma.stock.findUnique.mockResolvedValue(null);
    mockPrisma.stock.create.mockResolvedValue({
      id: 5,
      ticker: 'IVVB11',
      name: 'IVVB11',
      market: 'BR',
      category: 'ETF',
      sector: 'Internacional',
      segment: 'S&P 500',
    });

    const req = {
      userId: 1,
      userRole: 'ADMIN',
      body: { ticker: 'ivvb11', category: 'ETF', sector: 'Internacional', segment: 'S&P 500' },
      ip: '127.0.0.1',
    } as unknown as AuthRequest;
    const res = createMockRes();

    await createAdminStock(req, res);
    expect(res.status).toHaveBeenCalledWith(201);
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({ ticker: 'IVVB11', category: 'ETF', sector: 'Internacional', segment: 'S&P 500' }),
    );
  });

  it('retorna 400 para payload inválido e 409 para ticker duplicado ao criar', async () => {
    const badReq = { userId: 1, userRole: 'ADMIN', body: { ticker: '' } } as unknown as AuthRequest;
    const badRes = createMockRes();
    await createAdminStock(badReq, badRes);
    expect(badRes.status).toHaveBeenCalledWith(400);

    mockPrisma.stock.findUnique.mockResolvedValue({ id: 1, ticker: 'PETR4' });
    const dupReq = { userId: 1, userRole: 'ADMIN', body: { ticker: 'PETR4', category: 'ACAO' } } as unknown as AuthRequest;
    const dupRes = createMockRes();
    await createAdminStock(dupReq, dupRes);
    expect(dupRes.status).toHaveBeenCalledWith(409);
  });

  it('edita um ticker existente e valida colisões e ID inexistente', async () => {
    const notFoundReq = {
      userId: 1,
      userRole: 'ADMIN',
      params: { id: '99' },
      body: { ticker: 'VALE3', category: 'ACAO' },
    } as unknown as AuthRequest;
    mockPrisma.stock.findUnique.mockResolvedValue(null);
    const notFoundRes = createMockRes();
    await updateAdminStock(notFoundReq, notFoundRes);
    expect(notFoundRes.status).toHaveBeenCalledWith(404);

    mockPrisma.stock.findUnique.mockResolvedValue({ id: 2, ticker: 'VALE3' });
    mockPrisma.stock.findFirst.mockResolvedValue(null);
    mockPrisma.stock.update.mockResolvedValue({
      id: 2,
      ticker: 'VALE3',
      name: 'Vale',
      market: 'BR',
      category: 'ACAO',
      sector: 'Materiais Básicos',
      segment: 'Mineração',
    });
    mockPrisma.transaction.findMany.mockResolvedValue([]);

    const okReq = {
      userId: 1,
      userRole: 'ADMIN',
      params: { id: '2' },
      body: { ticker: 'VALE3', category: 'ACAO', name: 'Vale', sector: 'Materiais Básicos', segment: 'Mineração' },
      ip: '127.0.0.1',
    } as unknown as AuthRequest;
    const okRes = createMockRes();
    await updateAdminStock(okReq, okRes);
    expect(okRes.json).toHaveBeenCalledWith(
      expect.objectContaining({ ticker: 'VALE3', sector: 'Materiais Básicos', segment: 'Mineração' }),
    );
  });

  it('exige confirmação (HTTP 409) ao remover ticker com usuários que possuem cotas e remove após confirm=true', async () => {
    mockPrisma.stock.findUnique.mockResolvedValue({ id: 1, ticker: 'PETR4', category: 'ACAO' });
    mockPrisma.transaction.findMany.mockResolvedValue([
      { userId: 7, type: 'BUY', quantity: '30' },
    ]);

    const unconfirmedReq = {
      userId: 1,
      userRole: 'ADMIN',
      params: { id: '1' },
      query: {},
      body: {},
    } as unknown as AuthRequest;
    const unconfirmedRes = createMockRes();
    await deleteAdminStock(unconfirmedReq, unconfirmedRes);

    expect(unconfirmedRes.status).toHaveBeenCalledWith(409);
    expect(unconfirmedRes.json).toHaveBeenCalledWith(
      expect.objectContaining({
        requiresConfirmation: true,
        holdersCount: 1,
        totalShares: 30,
      }),
    );
    expect(mockPrisma.stock.delete).not.toHaveBeenCalled();

    const confirmedReq = {
      userId: 1,
      userRole: 'ADMIN',
      params: { id: '1' },
      query: { confirm: 'true' },
      body: {},
      ip: '127.0.0.1',
    } as unknown as AuthRequest;
    const confirmedRes = createMockRes();
    await deleteAdminStock(confirmedReq, confirmedRes);

    expect(mockPrisma.stockPrice.deleteMany).toHaveBeenCalledWith({ where: { stockId: 1 } });
    expect(mockPrisma.stockDividend.deleteMany).toHaveBeenCalledWith({ where: { stockId: 1 } });
    expect(mockPrisma.userDividend.deleteMany).toHaveBeenCalledWith({ where: { stockId: 1 } });
    expect(mockPrisma.transaction.deleteMany).toHaveBeenCalledWith({ where: { stockId: 1 } });
    expect(mockPrisma.stock.delete).toHaveBeenCalledWith({ where: { id: 1 } });
    expect(confirmedRes.status).toHaveBeenCalledWith(204);
  });

  it('remove diretamente ticker sem cotas ou movimentações vinculadas', async () => {
    mockPrisma.stock.findUnique.mockResolvedValue({ id: 9, ticker: 'ERRADO99', category: 'ACAO' });
    mockPrisma.transaction.findMany.mockResolvedValue([]);

    const req = {
      userId: 1,
      userRole: 'ADMIN',
      params: { id: '9' },
      query: {},
      body: {},
    } as unknown as AuthRequest;
    const res = createMockRes();
    await deleteAdminStock(req, res);

    expect(mockPrisma.stock.delete).toHaveBeenCalledWith({ where: { id: 9 } });
    expect(res.status).toHaveBeenCalledWith(204);
  });
});

describe('Bloqueio de tickers não cadastrados em movimentações e dividendos', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('rejeita compra/venda com ticker não cadastrado sem criar ativo no banco', async () => {
    mockPrisma.stock.findUnique.mockResolvedValue(null);

    const req = {
      userId: 2,
      userRole: 'USER',
      body: { ticker: 'PETR44', type: 'BUY', quantity: 10, price: 30, date: '2026-01-10' },
    } as unknown as AuthRequest;
    const res = createMockRes();

    await createTransaction(req, res);
    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith({
      error: 'Ticker "PETR44" não está cadastrado nos ativos aceitos pelo portal.',
    });
    expect(mockPrisma.stock.create).not.toHaveBeenCalled();
    expect(mockPrisma.transaction.create).not.toHaveBeenCalled();
  });

  it('rejeita importação CSV quando nenhum ticker está cadastrado nos ativos aceitos', async () => {
    mockPrisma.portfolio.findFirst.mockResolvedValue({ id: 1 });
    mockPrisma.stock.findUnique.mockResolvedValue(null);

    const req = {
      userId: 2,
      userRole: 'USER',
      body: { csv: 'Ticker;Cotas;Operação;Valor;Data\nNAOEXISTE;10;COMPRA;20.00;2026-01-10' },
    } as unknown as AuthRequest;
    const res = createMockRes();

    await importTransactionsCsv(req, res);
    expect(res.status).toHaveBeenCalledWith(400);
    expect(res.json).toHaveBeenCalledWith(
      expect.objectContaining({
        error: 'Nenhuma movimentação foi importada',
        details: ['Linha 2: ticker "NAOEXISTE" não está cadastrado nos ativos aceitos pelo portal'],
      }),
    );
    expect(mockPrisma.stock.create).not.toHaveBeenCalled();
  });

  it('rejeita dividendos (manual e central) para ticker não cadastrado', async () => {
    mockPrisma.stock.findUnique.mockResolvedValue(null);

    const manualReq = {
      userId: 2,
      userRole: 'USER',
      body: { ticker: 'FAKE11', amount: 10, comDate: '2026-01-01', paymentDate: '2026-01-10', type: 'DIVIDENDO' },
    } as unknown as AuthRequest;
    const manualRes = createMockRes();
    await createManualUserDividend(manualReq, manualRes);
    expect(manualRes.status).toHaveBeenCalledWith(400);

    const centralReq = {
      userId: 1,
      userRole: 'ADMIN',
      body: { ticker: 'FAKE11', amountPerShare: 0.5, comDate: '2026-01-01', paymentDate: '2026-01-10', type: 'DIVIDENDO' },
    } as unknown as AuthRequest;
    const centralRes = createMockRes();
    await createStockDividend(centralReq, centralRes);
    expect(centralRes.status).toHaveBeenCalledWith(400);
    expect(mockPrisma.stock.create).not.toHaveBeenCalled();
  });
});
