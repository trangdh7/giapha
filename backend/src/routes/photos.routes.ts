import { Router } from 'express';
import * as c from '../controllers/photos.controller';

export const photosRoutes = Router();

photosRoutes.get('/member/:memberId', c.byMember);
photosRoutes.post('/', c.create);
photosRoutes.delete('/:id', c.remove);