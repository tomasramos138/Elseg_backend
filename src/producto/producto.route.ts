import { Router } from 'express'
import { roleAuthMiddleware, authMiddleware } from '../auth/auth.middleware.js' 
import { sanitizeProductoInput, findAll, findOne, add, update, remove, countStock, rutaUpload, subirImagenProducto, findByNameStart, findByCategoriaStart, findByPrecioRange} from './producto.controler.js'

export const productoRouter = Router()
productoRouter.get('/' ,findAll)
productoRouter.get('/stockTotal', authMiddleware, roleAuthMiddleware('admin') ,countStock)
productoRouter.get('/searchCat', findByCategoriaStart)
productoRouter.get('/search', findByNameStart)
productoRouter.get('/searchPrecio', findByPrecioRange)
productoRouter.get('/:id', findOne)
productoRouter.post('/', authMiddleware, roleAuthMiddleware('admin'), sanitizeProductoInput, add)
productoRouter.put('/:id', authMiddleware, roleAuthMiddleware('admin'), sanitizeProductoInput, update)
productoRouter.patch('/:id', authMiddleware, roleAuthMiddleware('admin'), sanitizeProductoInput, update)
productoRouter.delete('/:id', authMiddleware, roleAuthMiddleware('admin'), remove)
productoRouter.post('/imagen',authMiddleware, roleAuthMiddleware('admin'), rutaUpload, subirImagenProducto)