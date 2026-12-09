import { Router } from 'express'
import { roleAuthMiddleware, authMiddleware } from '../auth/auth.middleware.js'
import { sanitizeCategoriaInput, findAll, findOne, add, update, remove, rutaUploadCategoria, subirImagenCategoria, findByNameStart,} from './categoria.controler.js'

export const CategoriaRouter = Router()
CategoriaRouter.get('/', findAll)
CategoriaRouter.get('/search', authMiddleware, roleAuthMiddleware('admin'), findByNameStart)
CategoriaRouter.get('/:id', authMiddleware, findOne)
CategoriaRouter.post('/', authMiddleware, roleAuthMiddleware('admin'), sanitizeCategoriaInput, add)
CategoriaRouter.put('/:id', authMiddleware, roleAuthMiddleware('admin'), sanitizeCategoriaInput, update)
CategoriaRouter.patch('/:id', authMiddleware, roleAuthMiddleware('admin'), sanitizeCategoriaInput, update)
CategoriaRouter.delete('/:id', authMiddleware, roleAuthMiddleware('admin'), remove)
CategoriaRouter.post('/imagen', authMiddleware, roleAuthMiddleware('admin'), rutaUploadCategoria, subirImagenCategoria)