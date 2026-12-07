import { MercadoPagoConfig, Preference, Payment } from "mercadopago";
import { Request, Response } from "express";
import "dotenv/config";
import { orm } from '../shared/orm.js';
import { Producto } from '../producto/producto.entity.js';
import { Venta } from "../venta/venta.entity.js";
import { ItemVenta } from "../item-venta/item.entity.js";
import { Cliente } from "../cliente/cliente.entity.js";

const client = new MercadoPagoConfig({
  accessToken: process.env.MP_ACCESS_TOKEN_SANDBOX as string,
});

export const createPreference = async (req: Request, res: Response) => {
  const em = orm.em.fork();
  
  try {
    const { items, clienteId } = req.body;

    // Validaciones
    if (!items?.length) return res.status(400).json({ error: "Carrito vacío" });
    if (!clienteId) return res.status(400).json({ error: "Falta cliente" });

    let ventaId = 0;

    await em.transactional(async (em) => {
      // Verificar stock
      for (const item of items) {
        const producto = await em.findOneOrFail(Producto, { id: item.id });
        if (producto.stock < item.quantity) {
          throw new Error(`Sin stock: ${producto.name}`);
        }
      }

      // Crear venta con el total en 0 y estado pendiente
      const venta = em.create(Venta, {
        fecha: new Date(),
        total: 0,
        estado: "pendiente",
        cliente: await em.findOneOrFail(Cliente, { id: clienteId }),
      });
      await em.persistAndFlush(venta);

      if (!venta.id) throw new Error("Error al crear la venta");
      ventaId = venta.id;

      // Crear items y descontar stock
      let total = 0;
      for (const item of items) {
        const producto = await em.findOneOrFail(Producto, { id: item.id });
        
        // Descontar stock
        producto.stock -= item.quantity;
        
        const subtotal = producto.precio * item.quantity;
        total += subtotal;

        em.create(ItemVenta, {
          cantidad: item.quantity,
          precio: producto.precio,
          subtotal,
          producto,
          venta,
        });
      }

      // Guardar total
      venta.total = total;
      await em.flush();
    });

    // Crear items para MercadoPago
    const mpItems = [];

    // Agregar productos, transforma cada item al formato requerido por MercadoPago
    for (const item of items) {
      const producto = await em.findOne(Producto, { id: item.id });
      mpItems.push({
        id: item.id.toString(),
        title: producto?.name || `Producto ${item.id}`,
        quantity: Number(item.quantity),
        unit_price: Number(item.precio),
        currency_id: "ARS",
      });
    }

    // Crear preferencia MP
    const preference = new Preference(client);
    const result = await preference.create({
      body: {
        items: mpItems,
        back_urls: {
          success: `${process.env.BACK_URL}/api/mercadopago/success`,
          failure: `${process.env.BACK_URL}/api/mercadopago/failure`,
        },
        external_reference: ventaId.toString(),
        auto_return: "approved",
      },
    });

    res.json({
      success: true,
      id: result.id,
      init_point: result.init_point,
      ventaId,
    });

  } catch (error: any) {
    console.error("Error:", error);
    res.status(500).json({ 
      success: false,
      error: error.message 
    });
  }
};

export const verifyFailure = async (req: Request, res: Response) => {
  const em = orm.em.fork();
  const { external_reference } = req.query;
  const frontendUrl = process.env.FRONT_URL as string;
  
  try {
    const ventaId = parseInt(external_reference as string);
    
    if (ventaId) {
      const venta = await em.findOne(Venta, { id: ventaId });
      
      if (venta && venta.estado === "pendiente") {
        await em.transactional(async (em) => {
          // Cambiar estado a cancelada
          venta.estado = "cancelada";
          
          // Obtener los items de la venta
          const itemsVenta = await em.find(ItemVenta, { venta: { id: ventaId } });
          
          // Reponer el stock de cada producto
          for (const item of itemsVenta) {
            const producto = await em.findOne(Producto, { id: item.producto.id });
            if (producto) {
              producto.stock += item.cantidad;
            }
          }
          
          await em.flush();
        });
      }
    }
  } catch (error) {
    console.error("Error en verifyFailure:", error);
  }
  
  return res.redirect(`${frontendUrl}/payment/failure`);
};

export const verifySuccess = async (req: Request, res: Response) => {
  const em = orm.em.fork();
  const { payment_id, external_reference } = req.query;
  const frontendUrl = process.env.FRONT_URL as string;

  // Si no hay id de pago lo trata como un pago fallido
  if (!payment_id) {
    return await verifyFailure(req, res);
  }

  // Vuelve a consultar el estado del pago a MercadoPago con el payment_id
  const payment = new Payment(client);
  const paymentInfo = await payment.get({
    id: payment_id as string,
  });

  const ventaId = parseInt(external_reference as string);

  const venta = await em.findOne(Venta, { id: ventaId });
  if (!venta) {
    return await verifyFailure(req, res);
  }

  if (paymentInfo.status === "approved") {
    venta.estado = "pagada";
    venta.pagoId = payment_id as string;
    await em.flush();
    return res.redirect(`${frontendUrl}/payment/success?venta_id=${ventaId}`);
  } else {
    return await verifyFailure(req, res);
  }
};

