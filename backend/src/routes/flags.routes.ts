import { Router } from 'express';
import * as c from '../controllers/flags.controller';

export const flagsRoutes = Router();

flagsRoutes.get('/', c.getAll);
flagsRoutes.post('/:key/set', c.set);