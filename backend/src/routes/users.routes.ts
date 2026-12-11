import { Router } from 'express';
import * as c from '../controllers/users.controller';

export const usersRoutes = Router();

usersRoutes.get('/', c.list);
usersRoutes.post('/', c.create);
usersRoutes.post('/:id/role', c.setRole);
usersRoutes.post('/:id/change-password', c.changePassword);
usersRoutes.post('/:id/email', c.setEmail);
usersRoutes.post('/:id/reset-password', c.resetPassword);
usersRoutes.post('/:id/set-active', c.setActive);
usersRoutes.delete('/:id', c.remove);