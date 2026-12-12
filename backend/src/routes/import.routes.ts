import { Router } from 'express';
import * as c from '../controllers/import.controller';

export const importRoutes = Router();

importRoutes.get('/template', c.template);
importRoutes.get('/export', c.exportAll);
importRoutes.post('/preview', c.preview);
importRoutes.post('/commit', c.commit);
