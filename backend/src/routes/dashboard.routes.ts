import { Router } from 'express';
import * as c from '../controllers/dashboard.controller';

export const dashboardRoutes = Router();

dashboardRoutes.get('/stats', c.stats);
dashboardRoutes.get('/recent-members', c.recentMembers);