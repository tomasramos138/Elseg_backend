import {Entity, Property, Cascade, ManyToOne, Rel, Collection, OneToMany,} from '@mikro-orm/core'
import { BaseEntity } from '../shared/baseEntity.entity.js'
import { Categoria } from "../categoria.prod/categoria.entity.js";
import { ItemVenta } from '../item-venta/item.entity.js'

  @Entity()
  export class Producto extends BaseEntity {
  @Property({ nullable: false })
  name!: string

  @Property({ type: 'text', nullable: true })
  descripcion!: string

  @ManyToOne(() => Categoria, { nullable: false })
  categoria!: Rel<Categoria>

  @Property({columnType: 'decimal(10,2)'})
  precio!: number

  @Property({ nullable: false })
  stock!: number

  @Property({ type: 'json', nullable: false })
  imagenes: string[] = [];

  @Property({ nullable: true })
  estado!: boolean 

  @OneToMany(() => ItemVenta, (itemVenta) => itemVenta.producto, {
    cascade: [Cascade.ALL],
  })
  itemsVenta = new Collection<ItemVenta>(this)
}