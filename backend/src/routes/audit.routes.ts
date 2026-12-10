import { Router } from 'express';
import * as c from '../controllers/audit.controller';

export const auditRoutes = Router();

auditRoutes.get('/recent', c.recent);