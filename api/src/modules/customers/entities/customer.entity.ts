import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
} from "typeorm";

@Entity("customers")
export class Customer {
  @PrimaryGeneratedColumn("uuid")
  id!: string;

  @Column({ type: "varchar", length: 120 })
  name!: string;

  @Column({ type: "varchar", length: 150, unique: true })
  email!: string;

  @Column({ type: "varchar", length: 20 })
  phone!: string;

  @Column({ type: "varchar", length: 150, nullable: true })
  street!: string | null;

  @Column({ type: "varchar", length: 20, nullable: true })
  number!: string | null;

  @Column({ type: "varchar", length: 100, nullable: true })
  complement!: string | null;

  @Column({ type: "varchar", length: 100, nullable: true })
  neighborhood!: string | null;

  @Column({ type: "varchar", length: 100, nullable: true })
  city!: string | null;

  @Column({ type: "varchar", length: 2, nullable: true })
  state!: string | null;

  @Column({ name: "zip_code", type: "varchar", length: 9, nullable: true })
  zipCode!: string | null;

  @CreateDateColumn({ name: "created_at", type: "timestamptz" })
  createdAt!: Date;

  @UpdateDateColumn({ name: "updated_at", type: "timestamptz" })
  updatedAt!: Date;
}
