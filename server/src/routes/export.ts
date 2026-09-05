import { Router } from 'express';
import { exportAuthMiddleware } from '../middleware/exportAuth';
import {
  exportTransactions,
  exportDividends,
  exportFixedIncome,
} from '../controllers/exportController';

const router = Router();

router.use(exportAuthMiddleware);

router.get('/transactions', exportTransactions);
router.get('/dividends', exportDividends);
router.get('/fixed-income', exportFixedIncome);

export default router;
