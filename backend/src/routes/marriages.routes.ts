import { Router } from 'express';
import * as c from '../controllers/marriages.controller';

export const marriagesRoutes = Router();

marriagesRoutes.post('/', c.create);
marriagesRoutes.put('/:id', c.update);
marriagesRoutes.delete('/:id', c.remove);