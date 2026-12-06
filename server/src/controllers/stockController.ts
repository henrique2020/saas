import { Response } from 'express';
import prisma from '../lib/prisma';
import { AuthRequest } from '../middleware/auth';
import { getQuote, getDividends, detectMarket, getAlphaUsageStats, getYahooMonthlySeries, getDailySeries } from '../services/marketData';
import { logAudit } from '../utils/auditLog';
import { summarizeTickerHolders, validateStockInput } from '../utils/stockCategory';

/**
 * Lista todos os tickers aceitos/cadastrados no portal para autocompletar e seleção pelos usuários.
 */
export async function listAcceptedStocks(_req: AuthRequest, res: Response): Promise<void> {
  try {
    const stocks = await prisma.stock.findMany({
      orderBy: { ticker: 'asc' },
      select: {
        id: true,
        ticker: true,
        name: true,
        market: true,
        category: true,
        sector: true,
        segment: true,
      },
    });
    res.json(stocks);
  } catch (error) {
    console.error('List accepted stocks error:', error);
    res.status(500).json({ error: 'Erro interno do servidor' });
  }
}

/**
 * Lista todos os tickers aceitos para a administração, incluindo quantidade de usuários
 * com cotas em aberto (`holdersCount`), total de cotas (`totalShares`) e total de movimentações.
 */
export async function listAdminStocks(req: AuthRequest, res: Response): Promise<void> {
  try {
    if (req.userRole !== 'ADMIN') {
      res.status(403).json({ error: 'Acesso restrito a administradores' });
      return;
    }

    const [stocks, transactions] = await Promise.all([
      prisma.stock.findMany({ orderBy: { ticker: 'asc' } }),
      prisma.transaction.findMany({
        select: { stockId: true, userId: true, type: true, quantity: true },
      }),
    ]);

    const txByStock = new Map<number, Array<{ userId: number; type: string; quantity: unknown }>>();
    for (const tx of transactions) {
      const list = txByStock.get(tx.stockId);
      if (list) list.push(tx);
      else txByStock.set(tx.stockId, [tx]);
    }

    const result = stocks.map((stock) => {
      const summary = summarizeTickerHolders(txByStock.get(stock.id) || []);
      return {
        ...stock,
        holdersCount: summary.holdersCount,
        totalShares: summary.totalShares,
        transactionsCount: summary.transactionsCount,
      };
    });

    res.json(result);
  } catch (error) {
    console.error('List admin stocks error:', error);
    res.status(500).json({ error: 'Erro interno do servidor' });
  }
}

/**
 * Cadastra um novo ticker aceito pelo portal (restrito a administradores).
 */
export async function createAdminStock(req: AuthRequest, res: Response): Promise<void> {
  try {
    if (req.userRole !== 'ADMIN') {
      res.status(403).json({ error: 'Acesso restrito a administradores' });
      return;
    }

    const { error, data } = validateStockInput(req.body);
    if (error || !data) {
      res.status(400).json({ error });
      return;
    }

    const existing = await prisma.stock.findUnique({ where: { ticker: data.ticker } });
    if (existing) {
      res.status(409).json({ error: `O ticker "${data.ticker}" já está cadastrado` });
      return;
    }

    const created = await prisma.stock.create({ data });

    await logAudit({
      userId: req.userId,
      action: 'STOCK_CREATE',
      entity: 'Stock',
      entityId: created.id,
      details: `${created.ticker} (${created.category}${created.sector ? `, setor: ${created.sector}` : ''}${created.segment ? `, segmento: ${created.segment}` : ''})`,
      ip: req.ip,
    });

    res.status(201).json({
      ...created,
      holdersCount: 0,
      totalShares: 0,
      transactionsCount: 0,
    });
  } catch (error) {
    console.error('Create admin stock error:', error);
    res.status(500).json({ error: 'Erro interno do servidor' });
  }
}

/**
 * Atualiza um ticker aceito existente (restrito a administradores).
 */
export async function updateAdminStock(req: AuthRequest, res: Response): Promise<void> {
  try {
    if (req.userRole !== 'ADMIN') {
      res.status(403).json({ error: 'Acesso restrito a administradores' });
      return;
    }

    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({ error: 'ID inválido' });
      return;
    }

    const existing = await prisma.stock.findUnique({ where: { id } });
    if (!existing) {
      res.status(404).json({ error: 'Ticker não encontrado' });
      return;
    }

    const { error, data } = validateStockInput(req.body);
    if (error || !data) {
      res.status(400).json({ error });
      return;
    }

    const duplicate = await prisma.stock.findFirst({
      where: { ticker: data.ticker, NOT: { id } },
    });
    if (duplicate) {
      res.status(409).json({ error: `Já existe outro ativo com o ticker "${data.ticker}"` });
      return;
    }

    const updated = await prisma.stock.update({
      where: { id },
      data,
    });

    const txs = await prisma.transaction.findMany({
      where: { stockId: id },
      select: { userId: true, type: true, quantity: true },
    });
    const summary = summarizeTickerHolders(txs);

    await logAudit({
      userId: req.userId,
      action: 'STOCK_UPDATE',
      entity: 'Stock',
      entityId: id,
      details: `${updated.ticker} (${updated.category}${updated.sector ? `, setor: ${updated.sector}` : ''}${updated.segment ? `, segmento: ${updated.segment}` : ''})`,
      ip: req.ip,
    });

    res.json({
      ...updated,
      holdersCount: summary.holdersCount,
      totalShares: summary.totalShares,
      transactionsCount: summary.transactionsCount,
    });
  } catch (error) {
    console.error('Update admin stock error:', error);
    res.status(500).json({ error: 'Erro interno do servidor' });
  }
}

/**
 * Remove um ticker aceito (restrito a administradores).
 * Se houver usuário(s) com cotas ou movimentações vinculadas e `confirm=true` não for informado,
 * retorna HTTP 409 solicitando confirmação explícita antes de excluir o ativo e seus vínculos.
 */
export async function deleteAdminStock(req: AuthRequest, res: Response): Promise<void> {
  try {
    if (req.userRole !== 'ADMIN') {
      res.status(403).json({ error: 'Acesso restrito a administradores' });
      return;
    }

    const id = Number(req.params.id);
    if (!Number.isInteger(id) || id <= 0) {
      res.status(400).json({ error: 'ID inválido' });
      return;
    }

    const existing = await prisma.stock.findUnique({ where: { id } });
    if (!existing) {
      res.status(404).json({ error: 'Ticker não encontrado' });
      return;
    }

    const txs = await prisma.transaction.findMany({
      where: { stockId: id },
      select: { userId: true, type: true, quantity: true },
    });
    const summary = summarizeTickerHolders(txs);

    const confirmed = req.query.confirm === 'true' || req.body?.confirm === true;
    if ((summary.holdersCount > 0 || summary.transactionsCount > 0) && !confirmed) {
      const errorMessage =
        summary.holdersCount > 0
          ? `Existem ${summary.holdersCount} usuário(s) com cotas de ${existing.ticker} (${summary.totalShares} cotas). Confirme para remover o ticker e todos os registros vinculados.`
          : `Existem ${summary.transactionsCount} movimentação(ões) históricas vinculadas a ${existing.ticker}. Confirme para remover o ticker e todos os registros vinculados.`;

      res.status(409).json({
        requiresConfirmation: true,
        holdersCount: summary.holdersCount,
        totalShares: summary.totalShares,
        transactionsCount: summary.transactionsCount,
        error: errorMessage,
      });
      return;
    }

    await prisma.$transaction(async (tx) => {
      await tx.stockPrice.deleteMany({ where: { stockId: id } });
      await tx.stockDividend.deleteMany({ where: { stockId: id } });
      await tx.userDividend.deleteMany({ where: { stockId: id } });
      await tx.transaction.deleteMany({ where: { stockId: id } });
      await tx.stock.delete({ where: { id } });
    });

    await logAudit({
      userId: req.userId,
      action: 'STOCK_DELETE',
      entity: 'Stock',
      entityId: id,
      details: `${existing.ticker} (${existing.category}) removido — holders: ${summary.holdersCount}, txs: ${summary.transactionsCount}`,
      ip: req.ip,
    });

    res.status(204).send();
  } catch (error) {
    console.error('Delete admin stock error:', error);
    res.status(500).json({ error: 'Erro interno do servidor' });
  }
}

export async function searchStocks(req: AuthRequest, res: Response): Promise<void> {
  try {
    const { q } = req.query;
    if (!q) {
      res.status(400).json({ error: 'Parâmetro q é obrigatório' });
      return;
    }

    const stocks = await prisma.stock.findMany({
      where: {
        OR: [
          { ticker: { contains: String(q).toUpperCase() } },
          { name: { contains: String(q) } },
        ],
      },
      take: 20,
    });

    res.json(stocks);
  } catch (error) {
    console.error('Search stocks error:', error);
    res.status(500).json({ error: 'Erro interno do servidor' });
  }
}

export async function getStockQuote(req: AuthRequest, res: Response): Promise<void> {
  try {
    const { ticker } = req.params;
    const upperTicker = String(ticker).toUpperCase();
    const market = detectMarket(upperTicker);
    const quote = await getQuote(upperTicker, market);

    if (!quote) {
      res.status(404).json({ error: 'Cotação não encontrada' });
      return;
    }

    res.json(quote);
  } catch (error) {
    console.error('Get quote error:', error);
    res.status(500).json({ error: 'Erro ao buscar cotação' });
  }
}

export async function getExternalDividends(req: AuthRequest, res: Response): Promise<void> {
  try {
    const { ticker } = req.params;
    const upperTicker = String(ticker).toUpperCase();
    const market = detectMarket(upperTicker);
    const dividends = await getDividends(upperTicker, market);

    if (!dividends) {
      res.json([]);
      return;
    }

    res.json(dividends);
  } catch (error) {
    console.error('Get external dividends error:', error);
    res.status(500).json({ error: 'Erro ao buscar dividendos externos' });
  }
}

export async function getStockHistory(req: AuthRequest, res: Response): Promise<void> {
  try {
    const { ticker } = req.params;
    const { days } = req.query;

    const stock = await prisma.stock.findUnique({ where: { ticker: String(ticker).toUpperCase() } });
    if (!stock) {
      res.status(404).json({ error: 'Ação não encontrada' });
      return;
    }

    const fromDate = new Date();
    fromDate.setDate(fromDate.getDate() - Number(days || 30));

    const prices = await prisma.stockPrice.findMany({
      where: {
        stockId: stock.id,
        date: { gte: fromDate },
      },
      orderBy: { date: 'asc' },
    });

    res.json(prices);
  } catch (error) {
    console.error('Get history error:', error);
    res.status(500).json({ error: 'Erro interno do servidor' });
  }
}

export async function listUserStocks(req: AuthRequest, res: Response): Promise<void> {
  try {
    const stocks = await prisma.stock.findMany({
      where: {
        transactions: { some: { userId: req.userId } },
      },
    });

    res.json(stocks);
  } catch (error) {
    console.error('List stocks error:', error);
    res.status(500).json({ error: 'Erro interno do servidor' });
  }
}

export async function getApiUsageStats(req: AuthRequest, res: Response): Promise<void> {
  try {
    if (req.userRole !== 'ADMIN') {
      res.status(403).json({ error: 'Acesso restrito' });
      return;
    }
    res.json(getAlphaUsageStats());
  } catch (error) {
    res.status(500).json({ error: 'Erro interno' });
  }
}

export async function syncMonthPrices(req: AuthRequest, res: Response): Promise<void> {
  try {
    if (req.userRole !== 'ADMIN') {
      res.status(403).json({ error: 'Acesso restrito' });
      return;
    }

    const stocks = await prisma.stock.findMany({
      orderBy: { ticker: 'asc' },
    });

    if (stocks.length === 0) {
      res.json({
        message: 'Nenhum ativo encontrado para sincronizar',
        month: new Date().toISOString().slice(0, 7),
        tickers: 0,
        totalBars: 0,
        details: [],
      });
      return;
    }

    const now = new Date();
    const currentMonth = now.getMonth();
    const currentYear = now.getFullYear();
    const results: { ticker: string; bars: number; error?: string }[] = [];

    for (const stock of stocks) {
      try {
        const market = (stock.market === 'BR' || stock.market === 'US')
          ? stock.market as 'BR' | 'US'
          : detectMarket(stock.ticker);

        let bars = await getYahooMonthlySeries(stock.ticker, market);

        if (!bars || bars.length === 0) {
          bars = await getDailySeries(stock.ticker, market);
        }

        if (!bars || bars.length === 0) {
          results.push({ ticker: stock.ticker, bars: 0, error: 'Sem dados' });
          continue;
        }

        let saved = 0;
        for (const bar of bars) {
          const date = new Date(`${bar.date}T00:00:00`);
          await prisma.stockPrice.upsert({
            where: { stockId_date: { stockId: stock.id, date } },
            update: {
              open: bar.open,
              high: bar.high,
              low: bar.low,
              close: bar.close,
              volume: BigInt(Math.trunc(bar.volume)),
            },
            create: {
              stockId: stock.id,
              date,
              open: bar.open,
              high: bar.high,
              low: bar.low,
              close: bar.close,
              volume: BigInt(Math.trunc(bar.volume)),
            },
          });
          saved++;
        }

        results.push({ ticker: stock.ticker, bars: saved });
      } catch (error: any) {
        results.push({ ticker: stock.ticker, bars: 0, error: error.message || 'Erro' });
      }

      await new Promise((resolve) => setTimeout(resolve, 150));
    }

    const totalBars = results.reduce((s, r) => s + r.bars, 0);

    await logAudit({
      userId: req.userId,
      action: 'SYNC_MONTH_PRICES',
      entity: 'stock_prices',
      details: `${results.length} tickers, ${totalBars} barras, mês ${currentYear}-${String(currentMonth + 1).padStart(2, '0')}`,
      ip: req.ip,
    });

    res.json({
      message: `Sincronização mensal concluída`,
      month: `${currentYear}-${String(currentMonth + 1).padStart(2, '0')}`,
      tickers: results.length,
      totalBars,
      details: results,
    });
  } catch (error) {
    console.error('Sync month error:', error);
    res.status(500).json({ error: 'Erro interno do servidor' });
  }
}
