import { Router } from 'express';
import { authMiddleware } from '../middleware/auth';
import {
  listApiKeys,
  createApiKey,
  renewApiKey,
  revokeApiKey,
} from '../controllers/apiKeyController';

const router = Router();

router.use(authMiddleware);

router.get('/', listApiKeys);
router.post('/', createApiKey);
router.put('/:id/renew', renewApiKey);
router.delete('/:id', revokeApiKey);

export default router;
