import { Router } from 'express';
import * as c from '../controllers/members.controller';

export const membersRoutes = Router();

membersRoutes.get('/', c.list);
membersRoutes.get('/pending', c.pending);
membersRoutes.get('/tree', c.tree);
membersRoutes.get('/detail/:id', c.getById);
membersRoutes.get('/:id/descendants', c.descendants);
membersRoutes.post('/', c.create);
membersRoutes.put('/:id', c.update);
membersRoutes.put('/:id/parents', c.setParents);
membersRoutes.delete('/:id', c.remove);
membersRoutes.post('/:id/restore', c.restore);
membersRoutes.post('/:id/approve', c.approve);