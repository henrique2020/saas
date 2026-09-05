import { Response } from 'express';
import { AuthRequest } from '../middleware/auth';
import prisma from '../lib/prisma';
import { generateApiKey, getSixMonthsFromNow } from '../utils/apiKey';

/**
 * Lista todas as chaves de API cadastradas pelo usuário autenticado.
 */
export async function listApiKeys(req: AuthRequest, res: Response): Promise<void> {
  const userId = req.userId!;

  try {
    const keys = await prisma.apiKey.findMany({
      where: { userId },
      select: {
        id: true,
        name: true,
        keyPrefix: true,
        expiresAt: true,
        lastUsedAt: true,
        createdAt: true,
      },
      orderBy: { createdAt: 'desc' },
    });

    res.json(keys);
  } catch {
    res.status(500).json({ error: 'Erro ao listar chaves de API' });
  }
}

/**
 * Cria uma nova chave de API para o usuário autenticado com validade inicial de 6 meses.
 * Retorna a chave bruta apenas uma vez no momento da criação.
 */
export async function createApiKey(req: AuthRequest, res: Response): Promise<void> {
  const userId = req.userId!;
  const { name } = req.body;

  if (!name || typeof name !== 'string' || !name.trim()) {
    res.status(400).json({ error: 'Nome da chave é obrigatório' });
    return;
  }

  try {
    const { rawKey, keyHash, keyPrefix, expiresAt } = generateApiKey();

    const record = await prisma.apiKey.create({
      data: {
        userId,
        name: name.trim(),
        keyHash,
        keyPrefix,
        expiresAt,
      },
      select: {
        id: true,
        name: true,
        keyPrefix: true,
        expiresAt: true,
        createdAt: true,
      },
    });

    res.status(201).json({
      apiKey: rawKey,
      record,
    });
  } catch {
    res.status(500).json({ error: 'Erro ao criar chave de API' });
  }
}

/**
 * Renova a validade de uma chave de API existente por mais 6 meses a partir da data atual.
 */
export async function renewApiKey(req: AuthRequest, res: Response): Promise<void> {
  const userId = req.userId!;
  const idParam = String(req.params.id);

  try {
    const apiKey = await prisma.apiKey.findFirst({
      where: { id: idParam, userId },
    });

    if (!apiKey) {
      res.status(404).json({ error: 'Chave de API não encontrada' });
      return;
    }

    const newExpiresAt = getSixMonthsFromNow();

    const updated = await prisma.apiKey.update({
      where: { id: idParam },
      data: { expiresAt: newExpiresAt },
      select: {
        id: true,
        name: true,
        keyPrefix: true,
        expiresAt: true,
        lastUsedAt: true,
        createdAt: true,
      },
    });

    res.json(updated);
  } catch {
    res.status(500).json({ error: 'Erro ao renovar chave de API' });
  }
}

/**
 * Revoga e exclui permanentemente uma chave de API do usuário autenticado.
 */
export async function revokeApiKey(req: AuthRequest, res: Response): Promise<void> {
  const userId = req.userId!;
  const idParam = String(req.params.id);

  try {
    const apiKey = await prisma.apiKey.findFirst({
      where: { id: idParam, userId },
    });

    if (!apiKey) {
      res.status(404).json({ error: 'Chave de API não encontrada' });
      return;
    }

    await prisma.apiKey.delete({
      where: { id: idParam },
    });

    res.json({ message: 'Chave de API revogada com sucesso' });
  } catch {
    res.status(500).json({ error: 'Erro ao revogar chave de API' });
  }
}
