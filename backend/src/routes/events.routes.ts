import { Router } from 'express';
import * as c from '../controllers/events.controller';

export const eventsRoutes = Router();

eventsRoutes.get('/', c.list);
eventsRoutes.post('/', c.create);
eventsRoutes.put('/:id', c.update);
eventsRoutes.delete('/:id', c.remove);