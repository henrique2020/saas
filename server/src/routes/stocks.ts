import { Router } from 'express';
import { authMiddleware } from '../middleware/auth';
import * as stockController from '../controllers/stockController';

const router = Router();
router.use(authMiddleware);

router.get('/accepted', stockController.listAcceptedStocks);
router.get('/search', stockController.searchStocks);
router.get('/admin/tickers', stockController.listAdminStocks);
router.post('/admin/tickers', stockController.createAdminStock);
router.put('/admin/tickers/:id', stockController.updateAdminStock);
router.delete('/admin/tickers/:id', stockController.deleteAdminStock);
router.get('/admin/api-usage', stockController.getApiUsageStats);
router.post('/admin/sync-month', stockController.syncMonthPrices);

router.get('/:ticker/quote', stockController.getStockQuote);
router.get('/:ticker/dividends-external', stockController.getExternalDividends);
router.get('/:ticker/history', stockController.getStockHistory);
router.get('/', stockController.listUserStocks);

export default router;
