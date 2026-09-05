import { useState, useEffect } from 'react';
import { Key, Copy, Check, Trash2, RefreshCw, Plus, AlertCircle, Calendar, Filter } from 'lucide-react';
import api from '../services/api';
import axios from 'axios';

export interface ApiKeyRecord {
  id: string;
  name: string;
  keyPrefix: string;
  expiresAt: string;
  lastUsedAt?: string | null;
  createdAt: string;
}

/**
 * Componente de gerenciamento de Chaves de API no painel de configurações do usuário.
 * Permite criar novas chaves (com validade inicial de 6 meses), revogar chaves ativas,
 * renovar a validade por +6 meses e copiar URLs prontas formatadas com filtros
 * de período e datas futuras para integração direta no Power BI ou ferramentas de BI.
 */
export default function ApiKeyManager() {
  const [keys, setKeys] = useState<ApiKeyRecord[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');
  const [newKeyName, setNewKeyName] = useState('');
  const [creating, setCreating] = useState(false);
  const [createdRawKey, setCreatedRawKey] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState(false);
  const [copiedUrl, setCopiedUrl] = useState<string | null>(null);
  const [actionLoadingId, setActionLoadingId] = useState<string | null>(null);

  // Filtros opcionais para geração de URLs de integração
  const [filterPeriod, setFilterPeriod] = useState<string>('');
  const [filterFuture, setFilterFuture] = useState<string>('');

  const fetchKeys = async (showLoading = false) => {
    if (showLoading) setLoading(true);
    setError('');
    try {
      const response = await api.get<ApiKeyRecord[]>('/auth/api-keys');
      setKeys(response.data);
    } catch (err: unknown) {
      const message =
        axios.isAxiosError(err) && err.response?.data?.error
          ? (err.response.data.error as string)
          : 'Erro ao carregar chaves de API';
      setError(message);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    let isMounted = true;
    api.get<ApiKeyRecord[]>('/auth/api-keys')
      .then((response) => {
        if (isMounted) {
          setKeys(response.data);
          setError('');
        }
      })
      .catch((err: unknown) => {
        if (isMounted) {
          const message =
            axios.isAxiosError(err) && err.response?.data?.error
              ? (err.response.data.error as string)
              : 'Erro ao carregar chaves de API';
          setError(message);
        }
      })
      .finally(() => {
        if (isMounted) {
          setLoading(false);
        }
      });

    return () => {
      isMounted = false;
    };
  }, []);

  const handleCreateKey = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!newKeyName.trim()) return;

    setCreating(true);
    setError('');
    setCreatedRawKey(null);

    try {
      const response = await api.post<{ apiKey: string; record: ApiKeyRecord }>('/auth/api-keys', {
        name: newKeyName.trim(),
      });
      setCreatedRawKey(response.data.apiKey);
      setNewKeyName('');
      await fetchKeys();
    } catch (err: unknown) {
      const message =
        axios.isAxiosError(err) && err.response?.data?.error
          ? (err.response.data.error as string)
          : 'Erro ao criar chave de API';
      setError(message);
    } finally {
      setCreating(false);
    }
  };

  const handleRenewKey = async (id: string) => {
    setActionLoadingId(id);
    setError('');
    try {
      await api.put(`/auth/api-keys/${id}/renew`);
      await fetchKeys();
    } catch (err: unknown) {
      const message =
        axios.isAxiosError(err) && err.response?.data?.error
          ? (err.response.data.error as string)
          : 'Erro ao renovar chave de API';
      setError(message);
    } finally {
      setActionLoadingId(null);
    }
  };

  const handleRevokeKey = async (id: string) => {
    if (!window.confirm('Tem certeza de que deseja revogar esta chave de API? O acesso externo por ela será interrompido imediatamente.')) {
      return;
    }
    setActionLoadingId(id);
    setError('');
    try {
      await api.delete(`/auth/api-keys/${id}`);
      await fetchKeys();
    } catch (err: unknown) {
      const message =
        axios.isAxiosError(err) && err.response?.data?.error
          ? (err.response.data.error as string)
          : 'Erro ao revogar chave de API';
      setError(message);
    } finally {
      setActionLoadingId(null);
    }
  };

  const copyToClipboard = (text: string, type: 'key' | 'url', urlId?: string) => {
    navigator.clipboard.writeText(text);
    if (type === 'key') {
      setCopiedKey(true);
      setTimeout(() => setCopiedKey(false), 2500);
    } else {
      setCopiedUrl(urlId || text);
      setTimeout(() => setCopiedUrl(null), 2500);
    }
  };

  const formatDate = (dateStr: string) => {
    try {
      return new Date(dateStr).toLocaleDateString('pt-BR', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
      });
    } catch {
      return dateStr;
    }
  };

  const isExpired = (expiresAtStr: string) => {
    return new Date() > new Date(expiresAtStr);
  };

  const baseUrl = `${window.location.protocol}//${window.location.hostname}${window.location.port ? `:${window.location.port}` : ''}`.replace(':5173', ':3001');

  const exportEndpoints = [
    {
      id: 'transactions',
      label: 'Renda Variável (Transações)',
      path: '/api/v1/export/transactions',
      description: 'Ticker, categoria, tipo (BUY/SELL), quantidade, preço, taxas e data.',
    },
    {
      id: 'dividends',
      label: 'Proventos & Dividendos',
      path: '/api/v1/export/dividends',
      description: 'Ticker, tipo (DIVIDENDO/JCP/RENDIMENTO), valor, data com e data pagamento.',
    },
    {
      id: 'fixed-income',
      label: 'Renda Fixa & Aportes',
      path: '/api/v1/export/fixed-income',
      description: 'Nome da operação, tipo de título/rendimento, taxa, aportes e alíquota IR %.',
    },
  ];

  const activeKeySample = createdRawKey || keys.find((k) => !isExpired(k.expiresAt))?.keyPrefix || 'SUA_CHAVE_API';

  return (
    <div className="space-y-6">
      <div className="flex items-center justify-between border-b border-border pb-4">
        <div>
          <h2 className="text-lg font-semibold text-foreground flex items-center gap-2">
            <Key className="w-5 h-5 text-primary" /> Chaves de API (Power BI & Integrações)
          </h2>
          <p className="text-sm text-muted-foreground mt-1">
            Gere chaves seguras para exportar seus dados de compras/vendas, dividendos e renda fixa para o Power BI, Excel ou outras ferramentas. Cada chave possui **validade de 6 meses** e pode ser renovada a qualquer momento.
          </p>
        </div>
      </div>

      {/* Formulário de Criação de Chave */}
      <form onSubmit={handleCreateKey} className="flex flex-col sm:flex-row gap-3 items-end">
        <div className="flex-1 w-full">
          <label className="block text-sm font-medium text-muted-foreground mb-1">
            Nome da Integração / Chave
          </label>
          <input
            type="text"
            placeholder="Ex: Power BI Desktop, Planilha Excel"
            value={newKeyName}
            onChange={(e) => setNewKeyName(e.target.value)}
            className="w-full border border-border rounded-lg px-3 py-2 text-foreground bg-white focus:outline-none focus:ring-2 focus:ring-ring text-sm"
            required
          />
        </div>
        <button
          type="submit"
          disabled={creating || !newKeyName.trim()}
          className="flex items-center justify-center gap-2 bg-primary text-white px-4 py-2 rounded-lg text-sm font-medium hover:opacity-90 transition disabled:opacity-50 w-full sm:w-auto shrink-0"
        >
          <Plus size={16} /> {creating ? 'Gerando...' : 'Gerar Chave (+6 Meses)'}
        </button>
      </form>

      {/* Modal/Alerta de Exibição da Chave Gerada */}
      {createdRawKey && (
        <div className="p-4 bg-amber-50 border border-amber-200 rounded-xl space-y-3">
          <div className="flex items-start gap-2">
            <AlertCircle className="w-5 h-5 text-amber-600 shrink-0 mt-0.5" />
            <div>
              <h4 className="text-sm font-semibold text-amber-900">Chave de API Gerada com Sucesso!</h4>
              <p className="text-xs text-amber-800 mt-0.5">
                Copie a chave abaixo agora. Por razões de segurança, **ela não será exibida novamente**.
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2 bg-white border border-amber-300 rounded-lg p-2">
            <code className="text-xs font-mono text-foreground flex-1 break-all select-all">
              {createdRawKey}
            </code>
            <button
              type="button"
              onClick={() => copyToClipboard(createdRawKey, 'key')}
              className="flex items-center gap-1 bg-amber-600 hover:bg-amber-700 text-white text-xs font-medium px-3 py-1.5 rounded transition shrink-0"
            >
              {copiedKey ? <Check size={14} /> : <Copy size={14} />}
              {copiedKey ? 'Copiado!' : 'Copiar'}
            </button>
          </div>
        </div>
      )}

      {error && <p className="text-sm text-red-600 bg-red-50 p-3 rounded-lg border border-red-200">{error}</p>}

      {/* Lista de Chaves Cadastradas */}
      <div className="space-y-3">
        <h3 className="text-sm font-medium text-foreground">Sua Lista de Chaves</h3>

        {loading ? (
          <p className="text-sm text-muted-foreground">Carregando chaves...</p>
        ) : keys.length === 0 ? (
          <div className="text-center py-6 border border-dashed border-border rounded-xl bg-gray-50/50">
            <p className="text-sm text-muted-foreground">Você ainda não possui nenhuma chave de API gerada.</p>
          </div>
        ) : (
          <div className="border border-border rounded-xl overflow-hidden divide-y divide-border bg-white shadow-sm">
            {keys.map((key) => {
              const expired = isExpired(key.expiresAt);
              return (
                <div
                  key={key.id}
                  className="p-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-gray-50/50 transition"
                >
                  <div className="space-y-1">
                    <div className="flex items-center gap-2">
                      <span className="font-semibold text-sm text-foreground">{key.name}</span>
                      <span className="font-mono text-xs bg-gray-100 text-gray-700 px-2 py-0.5 rounded border border-gray-200">
                        {key.keyPrefix}...
                      </span>
                      {expired ? (
                        <span className="text-xs bg-red-100 text-red-700 font-medium px-2 py-0.5 rounded">
                          Expirada
                        </span>
                      ) : (
                        <span className="text-xs bg-emerald-100 text-emerald-700 font-medium px-2 py-0.5 rounded">
                          Ativa
                        </span>
                      )}
                    </div>
                    <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs text-muted-foreground">
                      <span className="flex items-center gap-1">
                        <Calendar size={12} /> Criada em: {formatDate(key.createdAt)}
                      </span>
                      <span className="flex items-center gap-1">
                        <Calendar size={12} /> Vencimento (6M): {formatDate(key.expiresAt)}
                      </span>
                      {key.lastUsedAt && (
                        <span>Último uso: {formatDate(key.lastUsedAt)}</span>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleRenewKey(key.id)}
                      disabled={actionLoadingId === key.id}
                      className="flex items-center gap-1 text-xs font-medium bg-blue-50 text-blue-700 hover:bg-blue-100 border border-blue-200 px-3 py-1.5 rounded-lg transition disabled:opacity-50"
                      title="Renova a validade da chave por mais 6 meses a partir de hoje"
                    >
                      <RefreshCw size={14} className={actionLoadingId === key.id ? 'animate-spin' : ''} />
                      Renovar (+6M)
                    </button>

                    <button
                      type="button"
                      onClick={() => handleRevokeKey(key.id)}
                      disabled={actionLoadingId === key.id}
                      className="flex items-center gap-1 text-xs font-medium bg-red-50 text-red-600 hover:bg-red-100 border border-red-200 px-3 py-1.5 rounded-lg transition disabled:opacity-50"
                      title="Revogar chave"
                    >
                      <Trash2 size={14} />
                      Revogar
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Seção de URLs de Integração do Power BI */}
      <div className="border-t border-border pt-6 space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <div>
            <h3 className="text-base font-semibold text-foreground">URLs de Conexão Direta (Power BI / Excel)</h3>
            <p className="text-xs text-muted-foreground mt-0.5">
              No Power BI Desktop, vá em **Obter Dados → Web** e insira uma das URLs abaixo.
            </p>
          </div>

          {/* Filtros Opcionais de Período e Data Futura */}
          <div className="flex items-center gap-2 bg-gray-50 border border-border rounded-lg p-2 shrink-0">
            <Filter size={14} className="text-muted-foreground" />
            <select
              value={filterPeriod}
              onChange={(e) => setFilterPeriod(e.target.value)}
              className="text-xs bg-white border border-border rounded px-2 py-1 text-foreground focus:outline-none"
              title="Filtro opcional de período"
            >
              <option value="">Todo o período</option>
              <option value="1m">Último 1 mês</option>
              <option value="6m">Últimos 6 meses</option>
              <option value="1y">Último 1 ano</option>
              <option value="5y">Últimos 5 anos</option>
            </select>

            <select
              value={filterFuture}
              onChange={(e) => setFilterFuture(e.target.value)}
              className="text-xs bg-white border border-border rounded px-2 py-1 text-foreground focus:outline-none"
              title="Permitir ou ocultar datas futuras"
            >
              <option value="">Com datas futuras</option>
              <option value="false">Sem datas futuras (até hoje)</option>
            </select>
          </div>
        </div>

        <div className="space-y-3">
          {exportEndpoints.map((ep) => {
            let fullUrl = `${baseUrl}${ep.path}?api_key=${activeKeySample}`;
            if (filterPeriod) fullUrl += `&period=${filterPeriod}`;
            if (filterFuture) fullUrl += `&future=${filterFuture}`;

            const isCopied = copiedUrl === ep.id;

            return (
              <div key={ep.id} className="bg-gray-50 border border-border rounded-xl p-3 space-y-2">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-semibold text-foreground">{ep.label}</span>
                  <span className="text-[11px] text-muted-foreground">{ep.description}</span>
                </div>
                <div className="flex items-center gap-2 bg-white border border-border rounded-lg p-2">
                  <input
                    type="text"
                    readOnly
                    value={fullUrl}
                    className="text-xs font-mono text-gray-700 bg-transparent flex-1 focus:outline-none select-all"
                  />
                  <button
                    type="button"
                    onClick={() => copyToClipboard(fullUrl, 'url', ep.id)}
                    className="flex items-center gap-1 bg-gray-100 hover:bg-gray-200 text-gray-800 text-xs font-medium px-3 py-1 rounded transition shrink-0"
                  >
                    {isCopied ? <Check size={14} className="text-emerald-600" /> : <Copy size={14} />}
                    {isCopied ? 'Copiado!' : 'Copiar URL'}
                  </button>
                </div>
              </div>
            );
          })}
        </div>
      </div>
    </div>
  );
}
