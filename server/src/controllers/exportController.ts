import { Response } from 'express';
import { ExportAuthRequest } from '../middleware/exportAuth';
import prisma from '../lib/prisma';
import { calculateUserDividends } from '../services/dividendService';

const MS_PER_DAY = 86_400_000;

function daysBetween(from: Date, to: Date): number {
  const a = Date.UTC(from.getFullYear(), from.getMonth(), from.getDate());
  const b = Date.UTC(to.getFullYear(), to.getMonth(), to.getDate());
  return Math.max(0, Math.round((b - a) / MS_PER_DAY));
}

function calculateIrRatePercent(days: number, taxExempt: boolean): number {
  if (taxExempt) return 0;
  if (days <= 180) return 22.5;
  if (days <= 360) return 20.0;
  if (days <= 720) return 17.5;
  return 15.0;
}

function formatDate(date: Date): string {
  return date.toISOString().split('T')[0];
}

function formatLocalCalendarDate(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}

/**
 * Filtra, ordena e formata proventos calculados (automáticos e manuais) para exportação enxuta.
 */
export function formatDividendsForExport(
  dividends: Array<{
    ticker: string;
    type: string;
    totalAmount: number;
    comDate: Date;
    paymentDate: Date;
    notes?: string | null;
  }>,
  filters: { startDate: Date | null; includeFuture: boolean },
  now: Date = new Date(),
) {
  const startDateStr = filters.startDate ? formatLocalCalendarDate(filters.startDate) : null;
  const todayStr = formatLocalCalendarDate(now);

  return dividends
    .filter((div) => {
      const paymentDateStr = formatDate(div.paymentDate);
      if (startDateStr && paymentDateStr < startDateStr) return false;
      if (!filters.includeFuture && paymentDateStr > todayStr) return false;
      return true;
    })
    .map((div) => ({
      ticker: div.ticker,
      type: div.type,
      amount: Math.round(div.totalAmount * 100) / 100,
      comDate: formatDate(div.comDate),
      paymentDate: formatDate(div.paymentDate),
      notes: div.notes || null,
    }))
    .sort((a, b) => a.paymentDate.localeCompare(b.paymentDate) || a.ticker.localeCompare(b.ticker));
}

/**
 * Realiza o parse dos parâmetros query `period` (1m, 6m, 1y, 5y) e `future` (false/0/nao)
 * para aplicação padronizada nos filtros de exportação.
 */
export function parseExportFilters(query: Record<string, unknown>): {
  startDate: Date | null;
  includeFuture: boolean;
} {
  const periodParam = typeof query.period === 'string' ? query.period.trim().toLowerCase() : '';
  const futureParam = typeof query.future === 'string' ? query.future.trim().toLowerCase() : '';

  let startDate: Date | null = null;
  if (periodParam) {
    const now = new Date();
    if (['1m', '1mes', '1mês'].includes(periodParam)) {
      startDate = new Date(now.getFullYear(), now.getMonth() - 1, now.getDate());
    } else if (['6m', '6meses'].includes(periodParam)) {
      startDate = new Date(now.getFullYear(), now.getMonth() - 6, now.getDate());
    } else if (['1y', '1a', '1ano'].includes(periodParam)) {
      startDate = new Date(now.getFullYear() - 1, now.getMonth(), now.getDate());
    } else if (['5y', '5a', '5anos'].includes(periodParam)) {
      startDate = new Date(now.getFullYear() - 5, now.getMonth(), now.getDate());
    }
  }

  let includeFuture = true;
  if (['false', '0', 'nao', 'não'].includes(futureParam)) {
    includeFuture = false;
  }

  return { startDate, includeFuture };
}

/**
 * Endpoint de exportação enxuta de movimentações de Renda Variável (compras e vendas) para Power BI.
 */
export async function exportTransactions(req: ExportAuthRequest, res: Response): Promise<void> {
  const userId = req.userId!;
  const { startDate, includeFuture } = parseExportFilters(req.query);
  const today = new Date();

  try {
    const dateFilter: { gte?: Date; lte?: Date } = {};
    if (startDate) {
      dateFilter.gte = startDate;
    }
    if (!includeFuture) {
      dateFilter.lte = today;
    }

    const whereClause: { userId: number; date?: { gte?: Date; lte?: Date } } = { userId };
    if (Object.keys(dateFilter).length > 0) {
      whereClause.date = dateFilter;
    }

    const transactions = await prisma.transaction.findMany({
      where: whereClause,
      include: {
        stock: {
          select: {
            ticker: true,
            category: true,
          },
        },
      },
      orderBy: { date: 'asc' },
    });

    const result = transactions.map((tx) => ({
      ticker: tx.stock.ticker,
      category: tx.stock.category,
      type: tx.type,
      quantity: Number(tx.quantity),
      price: Number(tx.price),
      fees: Number(tx.fees),
      date: formatDate(tx.date),
      notes: tx.notes || null,
    }));

    res.json(result);
  } catch {
    res.status(500).json({ error: 'Erro ao exportar transações' });
  }
}

/**
 * Endpoint de exportação enxuta de proventos de Renda Variável (automáticos + manuais: dividendos, JCP, rendimentos) para Power BI.
 */
export async function exportDividends(req: ExportAuthRequest, res: Response): Promise<void> {
  const userId = req.userId!;
  const filters = parseExportFilters(req.query);

  try {
    const { dividends } = await calculateUserDividends(userId);
    const result = formatDividendsForExport(dividends, filters);

    res.json(result);
  } catch {
    res.status(500).json({ error: 'Erro ao exportar proventos' });
  }
}

/**
 * Endpoint de exportação de investimentos e aportes de Renda Fixa com cálculo de dias de posse e IR regressivo.
 */
export async function exportFixedIncome(req: ExportAuthRequest, res: Response): Promise<void> {
  const userId = req.userId!;
  const { startDate, includeFuture } = parseExportFilters(req.query);
  const today = new Date();

  try {
    const fixedIncomes = await prisma.fixedIncome.findMany({
      where: { userId },
      include: {
        contributions: {
          orderBy: { date: 'asc' },
        },
      },
      orderBy: { createdAt: 'asc' },
    });

    const result: Array<{
      name: string;
      investmentType: string;
      yieldType: string;
      rate: number;
      maturityDate: string;
      taxExempt: boolean;
      settledAmount: number | null;
      settledDate: string | null;
      contributionAmount: number;
      contributionDate: string;
      daysHeld: number;
      applicableIrRatePercent: number;
      notes: string | null;
    }> = [];

    for (const fi of fixedIncomes) {
      const refDate = fi.settledDate || today;

      if (fi.contributions.length === 0) {
        const cDate = fi.createdAt;
        if (startDate && cDate < startDate) continue;
        if (!includeFuture && cDate > today) continue;

        result.push({
          name: fi.name,
          investmentType: fi.investmentType,
          yieldType: fi.yieldType,
          rate: Number(fi.rate),
          maturityDate: formatDate(fi.maturityDate),
          taxExempt: fi.taxExempt,
          settledAmount: fi.settledAmount ? Number(fi.settledAmount) : null,
          settledDate: fi.settledDate ? formatDate(fi.settledDate) : null,
          contributionAmount: 0,
          contributionDate: formatDate(cDate),
          daysHeld: daysBetween(cDate, refDate),
          applicableIrRatePercent: calculateIrRatePercent(
            daysBetween(cDate, refDate),
            fi.taxExempt
          ),
          notes: fi.notes || null,
        });
      } else {
        for (const contrib of fi.contributions) {
          const cDate = contrib.date;
          if (startDate && cDate < startDate) continue;
          if (!includeFuture && cDate > today) continue;

          const daysHeld = daysBetween(cDate, refDate);
          result.push({
            name: fi.name,
            investmentType: fi.investmentType,
            yieldType: fi.yieldType,
            rate: Number(fi.rate),
            maturityDate: formatDate(fi.maturityDate),
            taxExempt: fi.taxExempt,
            settledAmount: fi.settledAmount ? Number(fi.settledAmount) : null,
            settledDate: fi.settledDate ? formatDate(fi.settledDate) : null,
            contributionAmount: Number(contrib.amount),
            contributionDate: formatDate(cDate),
            daysHeld,
            applicableIrRatePercent: calculateIrRatePercent(daysHeld, fi.taxExempt),
            notes: contrib.notes || fi.notes || null,
          });
        }
      }
    }

    res.json(result);
  } catch {
    res.status(500).json({ error: 'Erro ao exportar renda fixa' });
  }
}
