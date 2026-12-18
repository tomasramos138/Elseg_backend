import { Request, Response, NextFunction } from 'express'
import { orm } from '../shared/orm.js'
import { Producto } from './producto.entity.js'
import multer from 'multer';
import fs from 'fs';
import path from 'path';
const em = orm.em

const storage = multer.diskStorage({
  destination: function (req, file, cb) {
    console.log('Configurando destino de subida de archivo...');
    const uploadPath = path.join(process.cwd(), 'public', 'imagenes');
    // Crear directorio si no existe
    if (!fs.existsSync(uploadPath)) {
      fs.mkdirSync(uploadPath, { recursive: true });
    }
    cb(null, uploadPath);
  },
  filename: function (req, file, cb) {
    // Guardar directamente con el nombre original
    cb(null, file.originalname);
  }
});

const upload = multer({ storage: storage });

function sanitizeProductoInput(req: Request, res: Response, next: NextFunction) {
  req.body.sanitizedInput = {
    name: req.body.name,
    descripcion: req.body.descripcion,
    precio: req.body.precio,
    stock: req.body.stock,
    imagenes: req.body.imagenes,
    categoria: req.body.categoria,
    estado: req.body.estado,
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
    const productos = await em.find(
      Producto,
      {},
      { populate: ['categoria'] }
    )
    res.status(200).json({ message: 'found all productos', data: productos })
  } catch (error: any) {
    res.status(500).json({ message: error.message })
  }
}

async function findOne(req: Request, res: Response) {
  try {
    const id = Number.parseInt(req.params.id)
    const producto = await em.findOneOrFail(
      Producto,
      { id },
      { populate: ['categoria'] }
    )
    res.status(200).json({ message: 'found producto', data: producto })
  } catch (error: any) {
    res.status(500).json({ message: error.message })
  }
}

async function add(req: Request, res: Response) {
  try {
    const producto = em.create(Producto, req.body.sanitizedInput)
    await em.flush()
    res.status(201).json({ message: 'producto created', data: producto })
  } catch (error: any) {
    res.status(500).json({ message: error.message })
  }
}

async function update(req: Request, res: Response) {
 try {
    const id = Number.parseInt(req.params.id)
    const productoToUpdate = await em.findOneOrFail(Producto, { id })
    em.assign(productoToUpdate, req.body.sanitizedInput)
    await em.flush()
    res
      .status(200)
      .json({ message: 'producto updated', data: productoToUpdate })
  } catch (error: any) {
    res.status(500).json({ message: error.message })
  }
}

async function remove(req: Request, res: Response) {
  try {
    const id = Number.parseInt(req.params.id);
    const producto = await em.findOneOrFail(Producto, { id });

    const imagenesList: string[] = Array.isArray(producto.imagenes)
      ? producto.imagenes
      : (producto as any).imagen
      ? [(producto as any).imagen]
      : [];

    for (const img of imagenesList) {
      if (!img || typeof img !== 'string') continue;

      // Extraer solo el nombre de archivo (funciona si es URL completa o nombre relativo)
      const fileName = path.basename(decodeURIComponent(img.split('?')[0]));
      const filePath = path.join(process.cwd(), 'public', 'imagenes', fileName);

      if (fs.existsSync(filePath)) {
        try {
          fs.unlinkSync(filePath);
        } catch (fsErr) {
          console.error(`No se pudo eliminar el archivo ${filePath}:`, fsErr);
        }
      }
    }

    await em.removeAndFlush(producto);
    res.status(200).json({ message: 'producto removed' });
  } catch (error: any) {
    res.status(500).json({ message: error.message });
  }
}

async function countStock(req: Request, res: Response) {
  try {
    const result = await em.execute('SELECT SUM(stock) as totalStock FROM producto')
    const totalStock = Number(result[0]?.totalStock ?? 0)

    res.status(200).json({ message: 'total stock', data: totalStock })
  } catch (error: any) {
    res.status(500).json({ message: error.message })
  }
}


function rutaUpload(req: Request, res: Response, next: NextFunction) {
  console.log('rutaUpload ejecutándose...');
  upload.array('imagenes', 10)(req, res, function (err) {
    if (err) {
      console.error('Error en multer:', err);
      return res.status(400).json({ message: `Error al subir archivos: ${err.message}` });
    }
    console.log('Multer completado, archivos:', req.files);
    next();
  });
}

async function subirImagenProducto(req: Request, res: Response) {
  console.log('SubirImagenProducto ejecutándose...');
  const files = req.files as Express.Multer.File[] | undefined;
  console.log('Archivos recibidos:', files);

  if (!files || files.length === 0) {
    console.log('No hay archivos en la request');
    return res.status(400).json({ message: 'No se ha subido ningún archivo' });
  }

  const filenames = files.map((file) => file.originalname);

  console.log('Imágenes guardadas correctamente');
  res.json({ 
    message: 'Imágenes subidas correctamente',
    filenames 
  });
}

async function findByNameStart(req: Request, res: Response) {
  try {
    const { q } = req.query;

    if (!q || typeof q !== "string") {
      return res.status(400).json({ message: "El parámetro 'q' es requerido" });
    }

    const productos = await em.find(
      Producto,
      {
        $or: [
          { name: { $like: `%${q.trim()}%` } },
        ]
      },
    );

    res.status(200).json({ 
      message: 'Productos encontrados', 
      data: productos 
    });
  } catch (error: any) {
    res.status(500).json({ message: error.message });
  }
}

async function findByCategoriaStart(req: Request, res: Response) {
  try {
    const { categoriaId } = req.query;

    if (!categoriaId) {
      return res.status(400).json({ message: "El parámetro 'categoriaId' es requerido" });
    }

    const id = parseInt(categoriaId as string);
    if (isNaN(id)) {
      return res.status(400).json({ message: "El parámetro 'categoriaId' debe ser un número válido" });
    }

    const productos = await em.createQueryBuilder(Producto)
      .select('*')
      .where({ categoria: id })
      .leftJoinAndSelect('categoria', 'c')
      .getResultList();

    res.status(200).json({ 
      message: 'Productos encontrados', 
      data: productos 
    });
  } catch (error: any) {
    res.status(500).json({ message: error.message });
  }
}

async function findByPrecioRange(req: Request, res: Response) {
  try {
    const { min, max } = req.query;

    if (min === undefined && max === undefined) {
      return res.status(400).json({ message: "Debe especificar al menos 'min' o 'max'" });
    }

    const precioFilter: Record<string, number> = {};

    if (min !== undefined && min !== '') {
      const minNum = Number(min);
      if (Number.isNaN(minNum)) {
        return res.status(400).json({ message: "El parámetro 'min' debe ser un número válido" });
      }
      precioFilter.$gte = minNum;
    }

    if (max !== undefined && max !== '') {
      const maxNum = Number(max);
      if (Number.isNaN(maxNum)) {
        return res.status(400).json({ message: "El parámetro 'max' debe ser un número válido" });
      }
      precioFilter.$lte = maxNum;
    }

    const productos = await em.find(
      Producto,
      { precio: precioFilter },
      { populate: ['categoria'] }
    );

    res.status(200).json({
      message: 'Productos encontrados',
      data: productos,
    });
  } catch (error: any) {
    res.status(500).json({ message: error.message });
  }
}

export { sanitizeProductoInput, findAll, findOne, add, update, remove, countStock, subirImagenProducto, rutaUpload, findByNameStart, findByCategoriaStart, findByPrecioRange}