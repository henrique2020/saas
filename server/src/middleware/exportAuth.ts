import { Request, Response, NextFunction } from 'express';
import prisma from '../lib/prisma';
import { hashApiKey } from '../utils/apiKey';

/**
 * Interface estendida do Request do Express para incluir o ID do usuário autenticado via API Key.
 */
export interface ExportAuthRequest extends Request {
  userId?: number;
}

/**
 * Middleware para validar autenticação via Chave de API em rotas de exportação (Power BI / Excel).
 * Suporta extração da chave a partir de:
 * 1. Cabeçalho Authorization: Bearer <sk_live_...>
 * 2. Cabeçalho X-API-Key: <sk_live_...>
 * 3. Parâmetro Query string ?api_key=<sk_live_...>
 */
export async function exportAuthMiddleware(
  req: ExportAuthRequest,
  res: Response,
  next: NextFunction
): Promise<void> {
  let rawKey: string | undefined;

  const authHeader = req.headers.authorization;
  const customHeader = req.headers['x-api-key'];
  const queryParam = req.query.api_key;

  if (authHeader && authHeader.startsWith('Bearer ')) {
    rawKey = authHeader.substring(7).trim();
  } else if (typeof customHeader === 'string' && customHeader.trim()) {
    rawKey = customHeader.trim();
  } else if (typeof queryParam === 'string' && queryParam.trim()) {
    rawKey = queryParam.trim();
  }

  if (!rawKey) {
    res.status(401).json({ error: 'Chave de API não fornecida' });
    return;
  }

  const keyHash = hashApiKey(rawKey);

  try {
    const apiKeyRecord = await prisma.apiKey.findUnique({
      where: { keyHash },
    });

    if (!apiKeyRecord) {
      res.status(401).json({ error: 'Chave de API inválida' });
      return;
    }

    if (new Date() > apiKeyRecord.expiresAt) {
      res.status(401).json({ error: 'Chave de API expirada. Renove a chave no painel de configurações.' });
      return;
    }

    req.userId = apiKeyRecord.userId;

    // Atualiza o último uso de forma assíncrona sem bloquear a requisição
    prisma.apiKey.update({
      where: { id: apiKeyRecord.id },
      data: { lastUsedAt: new Date() },
    }).catch(() => {});

    next();
  } catch {
    res.status(500).json({ error: 'Erro ao validar chave de API' });
  }
}
