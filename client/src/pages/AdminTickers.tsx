import { useState, useEffect } from 'react';
import type { FormEvent } from 'react';
import { Tags, Plus, X, Trash2, Pencil, AlertTriangle, Search } from 'lucide-react';
import axios from 'axios';
import api from '../services/api';
import { useAuth } from '../context/AuthContext';
import type { AdminStock, StockCategory } from '../types';

const CATEGORY_OPTIONS: Array<{ value: StockCategory; label: string }> = [
  { value: 'ACAO', label: 'Ação' },
  { value: 'FII', label: 'FII' },
  { value: 'ETF', label: 'ETF' },
  { value: 'BDR', label: 'BDR' },
  { value: 'REIT', label: 'REIT' },
  { value: 'CRIPTO', label: 'Cripto' },
  { value: 'OUTRO', label: 'Outro' },
];

const CATEGORY_LABEL: Record<string, string> = {
  ACAO: 'Ação',
  FII: 'FII',
  ETF: 'ETF',
  BDR: 'BDR',
  REIT: 'REIT',
  CRIPTO: 'Cripto',
  OUTRO: 'Outro',
};

const CATEGORY_BADGE_CLASS: Record<string, string> = {
  ACAO: 'bg-blue-100 text-blue-700',
  FII: 'bg-purple-100 text-purple-700',
  ETF: 'bg-cyan-100 text-cyan-700',
  BDR: 'bg-amber-100 text-amber-700',
  REIT: 'bg-green-100 text-green-700',
  CRIPTO: 'bg-amber-100 text-amber-700',
  OUTRO: 'bg-muted text-muted-foreground',
};

const emptyForm = {
  ticker: '',
  category: 'ACAO' as StockCategory,
  sector: '',
  segment: '',
  name: '',
  market: '' as '' | 'BR' | 'US',
};

/**
 * Página administrativa para gerenciamento dos tickers aceitos pelo portal.
 * Permite adicionar, editar e remover ativos, exibindo confirmação reforçada
 * quando há usuários com cotas ou movimentações vinculadas ao ticker.
 */
export default function AdminTickers() {
  const { user } = useAuth();
  const [stocks, setStocks] = useState<AdminStock[]>([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [filterCategory, setFilterCategory] = useState<'ALL' | StockCategory>('ALL');

  const [showForm, setShowForm] = useState(false);
  const [editingId, setEditingId] = useState<number | null>(null);
  const [form, setForm] = useState({ ...emptyForm });
  const [formError, setFormError] = useState('');
  const [formLoading, setFormLoading] = useState(false);

  const [deleteTarget, setDeleteTarget] = useState<AdminStock | null>(null);
  const [deleteLoading, setDeleteLoading] = useState(false);
  const [deleteError, setDeleteError] = useState('');

  useEffect(() => {
    document.title = 'Tickers Aceitos';
    if (user?.role !== 'ADMIN') return;
    let isMounted = true;
    api.get('/stocks/admin/tickers')
      .then((res) => {
        if (isMounted) {
          setStocks(res.data || []);
          setLoading(false);
        }
      })
      .catch((err) => {
        if (isMounted) {
          console.error('Error loading admin tickers:', err);
          setLoading(false);
        }
      });
    return () => {
      isMounted = false;
    };
  }, [user]);

  const loadData = async () => {
    try {
      const res = await api.get('/stocks/admin/tickers');
      setStocks(res.data || []);
    } catch (error) {
      console.error('Error loading admin tickers:', error);
    } finally {
      setLoading(false);
    }
  };

  const openCreate = () => {
    setEditingId(null);
    setForm({ ...emptyForm });
    setFormError('');
    setShowForm(true);
  };

  const openEdit = (stock: AdminStock) => {
    setEditingId(stock.id);
    setForm({
      ticker: stock.ticker,
      category: (stock.category || 'ACAO') as StockCategory,
      sector: stock.sector || '',
      segment: stock.segment || '',
      name: stock.name === stock.ticker ? '' : stock.name,
      market: stock.market || '',
    });
    setFormError('');
    setShowForm(true);
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setFormError('');
    setFormLoading(true);

    const payload = {
      ticker: form.ticker.trim().toUpperCase(),
      category: form.category,
      sector: form.sector.trim() || null,
      segment: form.segment.trim() || null,
      name: form.name.trim() || null,
      market: form.market || undefined,
    };

    try {
      if (editingId) await api.put(`/stocks/admin/tickers/${editingId}`, payload);
      else await api.post('/stocks/admin/tickers', payload);

      setShowForm(false);
      setEditingId(null);
      setForm({ ...emptyForm });
      loadData();
    } catch (err: unknown) {
      const message = axios.isAxiosError(err) && err.response?.data?.error
        ? (err.response.data.error as string)
        : 'Erro ao salvar ticker';
      setFormError(message);
    } finally {
      setFormLoading(false);
    }
  };

  const openDeleteModal = (stock: AdminStock) => {
    setDeleteError('');
    setDeleteTarget(stock);
  };

  const confirmDelete = async () => {
    if (!deleteTarget) return;
    setDeleteLoading(true);
    setDeleteError('');
    try {
      await api.delete(`/stocks/admin/tickers/${deleteTarget.id}?confirm=true`);
      setDeleteTarget(null);
      loadData();
    } catch (err: unknown) {
      const message = axios.isAxiosError(err) && err.response?.data?.error
        ? (err.response.data.error as string)
        : 'Erro ao remover ticker';
      setDeleteError(message);
    } finally {
      setDeleteLoading(false);
    }
  };

  if (user?.role !== 'ADMIN') {
    return (
      <main className="max-w-7xl mx-auto px-3 sm:px-6 py-4 sm:py-8">
        <div className="bg-white rounded-xl p-4 sm:p-6 shadow-sm border border-border text-muted-foreground">
          Acesso restrito a administradores.
        </div>
      </main>
    );
  }

  const normalizedSearch = search.trim().toLowerCase();
  const visible = stocks.filter((s) => {
    if (filterCategory !== 'ALL' && s.category !== filterCategory) return false;
    if (!normalizedSearch) return true;
    return (
      s.ticker.toLowerCase().includes(normalizedSearch) ||
      (s.name || '').toLowerCase().includes(normalizedSearch) ||
      (s.sector || '').toLowerCase().includes(normalizedSearch) ||
      (s.segment || '').toLowerCase().includes(normalizedSearch)
    );
  });

  const formatShares = (value: number) =>
    new Intl.NumberFormat('pt-BR', { maximumFractionDigits: 6 }).format(value);

  return (
    <main className="max-w-6xl mx-auto px-3 sm:px-6 py-4 sm:py-8">
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-3 mb-6">
        <div className="flex items-center gap-3">
          <h1 className="text-xl font-bold text-foreground flex items-center gap-2">
            <Tags size={20} /> Tickers Aceitos
          </h1>
          <span className="text-sm text-muted-foreground">({visible.length} registros)</span>
        </div>
        <button
          onClick={openCreate}
          className="flex items-center justify-center gap-2 bg-primary text-white px-4 py-2 rounded-lg text-sm font-medium hover:opacity-90 transition w-full sm:w-auto"
        >
          <Plus size={16} /> Novo ticker
        </button>
      </div>

      <p className="text-sm text-muted-foreground mb-6">
        Apenas tickers cadastrados nesta lista são aceitos ao registrar compras, vendas ou dividendos no portal,
        evitando a busca de cotações para ativos digitados incorretamente.
      </p>

      <div className="flex flex-col sm:flex-row sm:items-center gap-3 mb-6">
        <div className="relative flex-1 sm:max-w-xs">
          <Search size={16} className="absolute left-3 top-1/2 -translate-y-1/2 text-muted-foreground" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Buscar ticker, setor ou segmento..."
            className="w-full pl-9 pr-3 py-2 border border-border rounded-lg text-sm bg-white focus:outline-none focus:ring-2 focus:ring-ring"
          />
        </div>

        <div className="flex gap-1 bg-muted rounded-lg p-1 overflow-x-auto max-w-full">
          <button
            onClick={() => setFilterCategory('ALL')}
            className={`px-3 py-1 text-xs font-medium rounded-md transition whitespace-nowrap shrink-0 ${
              filterCategory === 'ALL' ? 'bg-primary text-white shadow-sm' : 'text-muted-foreground hover:text-foreground'
            }`}
          >
            Todos
          </button>
          {CATEGORY_OPTIONS.map((opt) => (
            <button
              key={opt.value}
              onClick={() => setFilterCategory(opt.value)}
              className={`px-3 py-1 text-xs font-medium rounded-md transition whitespace-nowrap shrink-0 ${
                filterCategory === opt.value ? 'bg-primary text-white shadow-sm' : 'text-muted-foreground hover:text-foreground'
              }`}
            >
              {opt.label}
            </button>
          ))}
        </div>
      </div>

      {showForm && (
        <div className="bg-white rounded-xl shadow-sm border border-border mb-6 sm:mb-8">
          <div className="p-4 sm:p-6 border-b border-border flex items-center justify-between">
            <h2 className="text-lg font-semibold text-foreground">
              {editingId ? 'Editar ticker' : 'Novo ticker'}
            </h2>
            <button
              onClick={() => { setShowForm(false); setEditingId(null); }}
              className="p-1 rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted transition"
              aria-label="Fechar formulário"
            >
              <X size={18} />
            </button>
          </div>
          <form onSubmit={handleSubmit} className="p-4 sm:p-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 sm:gap-4">
            <div>
              <label className="block text-sm font-medium text-muted-foreground mb-1">
                Ticker <span className="text-red-600">*</span>
              </label>
              <input
                type="text"
                value={form.ticker}
                onChange={(e) => setForm({ ...form, ticker: e.target.value.toUpperCase() })}
                placeholder="Ex: PETR4, HGLG11, AAPL"
                maxLength={20}
                required
                className="w-full border border-border rounded-lg px-3 py-2 text-foreground bg-white focus:outline-none focus:ring-2 focus:ring-ring uppercase"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-muted-foreground mb-1">
                Tipo <span className="text-red-600">*</span>
              </label>
              <select
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value as StockCategory })}
                required
                className="w-full border border-border rounded-lg px-3 py-2 text-foreground bg-white focus:outline-none focus:ring-2 focus:ring-ring"
              >
                {CATEGORY_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>{opt.label}</option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-muted-foreground mb-1">Mercado</label>
              <select
                value={form.market}
                onChange={(e) => setForm({ ...form, market: e.target.value as '' | 'BR' | 'US' })}
                className="w-full border border-border rounded-lg px-3 py-2 text-foreground bg-white focus:outline-none focus:ring-2 focus:ring-ring"
              >
                <option value="">Automático (BR/US)</option>
                <option value="BR">Brasil (BR)</option>
                <option value="US">Estados Unidos (US)</option>
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-muted-foreground mb-1">Setor (opcional)</label>
              <input
                type="text"
                value={form.sector}
                onChange={(e) => setForm({ ...form, sector: e.target.value })}
                placeholder="Ex: Financeiro, Energia, Logística"
                maxLength={100}
                className="w-full border border-border rounded-lg px-3 py-2 text-foreground bg-white focus:outline-none focus:ring-2 focus:ring-ring"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-muted-foreground mb-1">Segmento (opcional)</label>
              <input
                type="text"
                value={form.segment}
                onChange={(e) => setForm({ ...form, segment: e.target.value })}
                placeholder="Ex: Bancos, Galpões Logísticos"
                maxLength={100}
                className="w-full border border-border rounded-lg px-3 py-2 text-foreground bg-white focus:outline-none focus:ring-2 focus:ring-ring"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-muted-foreground mb-1">Nome (opcional)</label>
              <input
                type="text"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                placeholder="Se vazio, usa o ticker"
                maxLength={200}
                className="w-full border border-border rounded-lg px-3 py-2 text-foreground bg-white focus:outline-none focus:ring-2 focus:ring-ring"
              />
            </div>

            {formError && <p className="sm:col-span-2 lg:col-span-3 text-sm text-red-600">{formError}</p>}

            <div className="sm:col-span-2 lg:col-span-3 flex gap-2">
              <button
                type="submit"
                disabled={formLoading}
                className="bg-primary text-white px-4 py-2 rounded-lg text-sm font-medium hover:opacity-90 transition disabled:opacity-50 w-full sm:w-auto"
              >
                {formLoading ? 'Salvando...' : 'Salvar'}
              </button>
              <button
                type="button"
                onClick={() => { setShowForm(false); setEditingId(null); }}
                className="px-4 py-2 rounded-lg text-sm font-medium border border-border text-foreground hover:bg-muted transition w-full sm:w-auto"
              >
                Cancelar
              </button>
            </div>
          </form>
        </div>
      )}

      <div className="bg-white rounded-xl shadow-sm border border-border overflow-hidden">
        {loading ? (
          <div className="p-4 sm:p-6 text-muted-foreground text-sm">Carregando...</div>
        ) : visible.length === 0 ? (
          <div className="p-4 sm:p-6 text-muted-foreground text-sm">Nenhum ticker encontrado</div>
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full min-w-[760px]">
              <thead>
                <tr className="border-b border-border bg-muted">
                  <th className="text-left px-4 py-3 text-sm font-medium text-muted-foreground">Ticker</th>
                  <th className="text-left px-4 py-3 text-sm font-medium text-muted-foreground">Tipo</th>
                  <th className="text-left px-4 py-3 text-sm font-medium text-muted-foreground">Setor</th>
                  <th className="text-left px-4 py-3 text-sm font-medium text-muted-foreground">Segmento</th>
                  <th className="text-center px-4 py-3 text-sm font-medium text-muted-foreground">Mercado</th>
                  <th className="text-center px-4 py-3 text-sm font-medium text-muted-foreground">Usuários c/ cotas</th>
                  <th className="text-right px-4 py-3 text-sm font-medium text-muted-foreground">Ações</th>
                </tr>
              </thead>
              <tbody>
                {visible.map((stock) => (
                  <tr key={stock.id} className="border-b border-border last:border-0 hover:bg-muted/50">
                    <td className="px-4 py-3 whitespace-nowrap">
                      <div className="text-sm font-semibold text-foreground">{stock.ticker}</div>
                      {stock.name && stock.name !== stock.ticker && (
                        <div className="text-xs text-muted-foreground">{stock.name}</div>
                      )}
                    </td>
                    <td className="px-4 py-3 whitespace-nowrap">
                      <span className={`text-xs font-medium px-2 py-1 rounded ${CATEGORY_BADGE_CLASS[stock.category] || 'bg-muted text-muted-foreground'}`}>
                        {CATEGORY_LABEL[stock.category] || stock.category}
                      </span>
                    </td>
                    <td className="px-4 py-3 text-sm text-muted-foreground">{stock.sector || '-'}</td>
                    <td className="px-4 py-3 text-sm text-muted-foreground">{stock.segment || '-'}</td>
                    <td className="px-4 py-3 text-sm text-center text-muted-foreground whitespace-nowrap">{stock.market}</td>
                    <td className="px-4 py-3 text-sm text-center whitespace-nowrap">
                      {stock.holdersCount > 0 ? (
                        <span className="text-xs font-medium px-2 py-1 rounded bg-amber-100 text-amber-700">
                          {stock.holdersCount} usuário(s) ({formatShares(stock.totalShares)})
                        </span>
                      ) : (
                        <span className="text-muted-foreground">-</span>
                      )}
                    </td>
                    <td className="px-4 py-3 text-right whitespace-nowrap">
                      <button
                        onClick={() => openEdit(stock)}
                        title="Editar"
                        className="p-2 rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted transition"
                      >
                        <Pencil size={16} />
                      </button>
                      <button
                        onClick={() => openDeleteModal(stock)}
                        title="Remover"
                        className="p-2 rounded-lg text-muted-foreground hover:text-red-600 hover:bg-muted transition"
                      >
                        <Trash2 size={16} />
                      </button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* Confirmation Modal for Removing Ticker */}
      {deleteTarget && (
        <div className="fixed inset-0 bg-black/40 z-50 flex items-end sm:items-center justify-center p-0 sm:p-4">
          <div className="bg-white w-full sm:max-w-md rounded-t-2xl sm:rounded-xl shadow-lg border border-border overflow-hidden">
            <div className="p-4 sm:p-5 border-b border-border flex items-center justify-between">
              <h3 className="text-base font-semibold text-foreground flex items-center gap-2">
                <AlertTriangle size={18} className="text-amber-600" />
                Remover ticker {deleteTarget.ticker}
              </h3>
              <button
                onClick={() => setDeleteTarget(null)}
                disabled={deleteLoading}
                className="p-1 rounded-lg text-muted-foreground hover:text-foreground hover:bg-muted transition"
                aria-label="Fechar"
              >
                <X size={18} />
              </button>
            </div>

            <div className="p-4 sm:p-5 space-y-3 text-sm">
              {deleteTarget.holdersCount > 0 ? (
                <div className="bg-amber-50 border border-amber-200 text-amber-700 px-3 py-2.5 rounded-lg space-y-1">
                  <p className="font-semibold">
                    Atenção: {deleteTarget.holdersCount} usuário(s) possuem cotas de {deleteTarget.ticker} (total de {formatShares(deleteTarget.totalShares)} cotas).
                  </p>
                  <p className="text-xs">
                    Ao confirmar, este ticker deixará de ser aceito e todas as movimentações, dividendos e cotações vinculados a ele serão removidos permanentemente.
                  </p>
                </div>
              ) : deleteTarget.transactionsCount > 0 ? (
                <div className="bg-amber-50 border border-amber-200 text-amber-700 px-3 py-2.5 rounded-lg space-y-1">
                  <p className="font-semibold">
                    Atenção: existem {deleteTarget.transactionsCount} movimentação(ões) históricas para {deleteTarget.ticker}.
                  </p>
                  <p className="text-xs">
                    Ao confirmar, o ticker e todos os registros históricos vinculados a ele serão excluídos.
                  </p>
                </div>
              ) : (
                <p className="text-muted-foreground">
                  Deseja remover o ticker <strong className="text-foreground">{deleteTarget.ticker}</strong> da lista de ativos aceitos pelo portal?
                </p>
              )}

              {deleteError && (
                <p className="text-sm text-red-600">{deleteError}</p>
              )}
            </div>

            <div className="px-4 sm:px-5 py-3 border-t border-border flex flex-col-reverse sm:flex-row sm:justify-end gap-2">
              <button
                type="button"
                onClick={() => setDeleteTarget(null)}
                disabled={deleteLoading}
                className="px-4 py-2 rounded-lg text-sm font-medium border border-border text-foreground hover:bg-muted transition"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={confirmDelete}
                disabled={deleteLoading}
                className="px-4 py-2 rounded-lg text-sm font-medium bg-red-600 text-white hover:bg-red-700 transition disabled:opacity-50"
              >
                {deleteLoading ? 'Removendo...' : 'Confirmar remoção'}
              </button>
            </div>
          </div>
        </div>
      )}
    </main>
  );
}
