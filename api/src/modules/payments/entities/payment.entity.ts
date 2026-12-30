import {
  Entity,
  PrimaryGeneratedColumn,
  Column,
  CreateDateColumn,
  UpdateDateColumn,
  OneToOne,
  JoinColumn,
} from "typeorm";

import { Appointment } from "../../appointments/entities/appointment.entity.js";

export enum PaymentStatus {
  PENDING = "pending",
  APPROVED = "approved",
  DECLINED = "declined",
  CANCELLED = "cancelled",
}

@Entity("payments")
export class Payment {
  @PrimaryGeneratedColumn("uuid")
  id!: string;

  @OneToOne(() => Appointment, { nullable: false })
  @JoinColumn({ name: "appointment_id" })
  appointment!: Appointment;

  @Column({ type: "decimal", precision: 10, scale: 2 })
  amount!: string;

  @Column({ name: "gateway_payment_id", type: "varchar", length: 100 })
  gatewayPaymentId!: string;

  @Column({ type: "varchar", length: 100, unique: true })
  reference!: string;

  @Column({ name: "pix_code", type: "text", nullable: true })
  pixCode!: string | null;

  @Column({
    type: "enum",
    enum: PaymentStatus,
    default: PaymentStatus.PENDING,
  })
  status!: PaymentStatus;

  @Column({ type: "boolean", default: true })
  simulated!: boolean;

  @CreateDateColumn({ name: "created_at", type: "timestamptz" })
  createdAt!: Date;

  @UpdateDateColumn({ name: "updated_at", type: "timestamptz" })
  updatedAt!: Date;
}
