import { Router } from 'express';
import * as c from '../controllers/auth.controller';

export const authRoutes = Router();

authRoutes.post('/login', c.login);
authRoutes.post('/logout', c.logout);
authRoutes.post('/change-password', c.changePassword);
authRoutes.post('/forgot', c.forgot);
