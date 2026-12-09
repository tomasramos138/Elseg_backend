import { Entity, Property, Cascade, ManyToOne, Rel, Collection, OneToMany, } from '@mikro-orm/core'
import { BaseEntity } from '../shared/baseEntity.entity.js'
import { Venta } from '../venta/venta.entity.js'

  @Entity()
export class Cliente extends BaseEntity {
  @Property({ nullable: false })
  name!: string

  @Property({ nullable: false })
  apellido!: string

  @Property({ nullable: true })
  telefono?: string

  @Property({ nullable: false })
  usuario!: string

  @Property({ nullable: false })
  contraseña!: string

  @Property({ nullable: false })
  rol!: string // 'admin', 'usuario'

  @OneToMany(() => Venta, (venta) => venta.cliente, {
    cascade: [Cascade.ALL],
  })
  ventac = new Collection<Venta>(this)
}
