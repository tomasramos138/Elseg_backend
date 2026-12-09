import { Request, Response, NextFunction } from 'express'
import { orm } from '../shared/orm.js'
import { Categoria } from './categoria.entity.js'
import multer from 'multer'
import fs from 'fs'
import path from 'path'

const em = orm.em

const storage = multer.diskStorage({
  destination: function (req, file, cb) {
    const uploadPath = path.join(process.cwd(), 'public', 'imagenes_categorias')
    if (!fs.existsSync(uploadPath)) {
      fs.mkdirSync(uploadPath, { recursive: true })
    }
    cb(null, uploadPath)
  },
  filename: function (req, file, cb) {
    cb(null, file.originalname)
  },
})

const upload = multer({ storage })

function sanitizeCategoriaInput(req: Request, res: Response, next: NextFunction) {
  req.body.sanitizedInput = {
    name: req.body.name,
    description: req.body.description,
    imagen: req.body.imagen,
  }

  Object.keys(req.body.sanitizedInput).forEach((key) => {
    if (req.body.sanitizedInput[key] === undefined) {
      delete req.body.sanitizedInput[key]
    }
  })
  next()
}

async function findAll(req: Request, res: Response) {
  try {
    const categorias = await em.find(Categoria, {})
    res.status(200).json({ message: 'found all categorias', data: categorias })
  } catch (error: any) {
    res.status(500).json({ message: error.message })
  }
}

async function findOne(req: Request, res: Response) {
  try {
    const id = Number.parseInt(req.params.id)
    const categorias = await em.findOneOrFail(Categoria, { id })
    res.status(200).json({ message: 'found categorias de productos', data: categorias })
  } catch (error: any) {
    res.status(500).json({ message: error.message })
  }
}

async function add(req: Request, res: Response) {
  try {
    const categorias = em.create(Categoria, req.body.sanitizedInput)
    await em.flush()
    res.status(201).json({ message: 'Categoria created', data: categorias })
  } catch (error: any) {
    res.status(500).json({ message: error.message })
  }
}

async function update(req: Request, res: Response) {
  try {
    const id = Number.parseInt(req.params.id)
    const categorias = em.getReference(Categoria, id)
    em.assign(categorias, req.body.sanitizedInput)
    await em.flush()
    res.status(200).json({ message: 'Categoria updated', data: categorias })
  } catch (error: any) {
    res.status(500).json({ message: error.message })
  }
}

async function remove(req: Request, res: Response) {
  try {
    const id = Number.parseInt(req.params.id)
    const categorias = em.getReference(Categoria, id)
    await em.removeAndFlush(categorias)
    res.status(200).send({ message: 'Categoria deleted' })
  } catch (error: any) {
    res.status(500).json({ message: error.message })
  }
}

function rutaUploadCategoria(req: Request, res: Response, next: NextFunction) {
  upload.single('imagen')(req, res, function (err) {
    if (err) {
      return res.status(400).json({ message: `Error al subir archivo: ${err.message}` })
    }
    next()
  })
}

async function subirImagenCategoria(req: Request, res: Response) {
  if (!req.file) {
    return res.status(400).json({ message: 'No se ha subido ningún archivo' })
  }

  res.json({
    message: 'Imagen subida correctamente',
    filename: req.file.originalname,
  })
}

async function findByNameStart(req: Request, res: Response) {
  try {
    const { q } = req.query

    if (!q || typeof q !== 'string') {
      return res.status(400).json({ message: "El parámetro 'q' es requerido" })
    }

    const categorias = await em.find(Categoria, {
      $or: [
        { name: { $like: `${q}%` } },
        { description: { $like: `${q}%` } },
      ],
    })

    res.status(200).json({
      message: 'Categorias encontradas',
      data: categorias,
    })
  } catch (error: any) {
    res.status(500).json({ message: error.message })
  }
}

export {
  sanitizeCategoriaInput,
  findAll,
  findOne,
  add,
  update,
  remove,
  rutaUploadCategoria,
  subirImagenCategoria,
  findByNameStart,
}
