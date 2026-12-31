import { MigrationInterface, QueryRunner } from "typeorm";

export class AddPaymentIntentStates1798736526419
  implements MigrationInterface
{
  name = "AddPaymentIntentStates1798736526419";

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `ALTER TYPE "payments_status_enum" ADD VALUE IF NOT EXISTS 'creating'`,
    );
    await queryRunner.query(
      `ALTER TYPE "payments_status_enum" ADD VALUE IF NOT EXISTS 'unknown'`,
    );
    await queryRunner.query(
      `ALTER TYPE "payments_status_enum" ADD VALUE IF NOT EXISTS 'failed'`,
    );

    await queryRunner.query(
      `CREATE TYPE "payments_gateway_status_enum" AS ENUM('pending', 'approved', 'declined', 'cancelled', 'failed')`,
    );
    await queryRunner.query(
      `ALTER TABLE "payments" ADD "gateway_status" "payments_gateway_status_enum"`,
    );
    await queryRunner.query(
      `UPDATE "payments"
       SET "gateway_status" = "status"::text::"payments_gateway_status_enum"
       WHERE "status"::text IN ('pending', 'approved', 'declined', 'cancelled', 'failed')`,
    );
    await queryRunner.query(
      `ALTER TABLE "payments" ALTER COLUMN "gateway_payment_id" DROP NOT NULL`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`
      DO $$
      BEGIN
        IF EXISTS (
          SELECT 1
          FROM "payments"
          WHERE "status"::text IN ('creating', 'unknown', 'failed')
             OR "gateway_payment_id" IS NULL
             OR (
               "status"::text IN ('pending', 'approved', 'declined', 'cancelled')
               AND "gateway_status" IS NULL
             )
             OR (
               "gateway_status" IS NOT NULL
               AND "gateway_status"::text <> "status"::text
             )
        ) THEN
          RAISE EXCEPTION
            'Cannot safely roll back payment intent states while new or divergent payment data exists';
        END IF;
      END $$;
    `);

    await queryRunner.query(
      `ALTER TABLE "payments" DROP COLUMN "gateway_status"`,
    );
    await queryRunner.query(
      `DROP TYPE "payments_gateway_status_enum"`,
    );
    await queryRunner.query(
      `ALTER TABLE "payments" ALTER COLUMN "gateway_payment_id" SET NOT NULL`,
    );
    await queryRunner.query(
      `ALTER TABLE "payments" ALTER COLUMN "status" DROP DEFAULT`,
    );
    await queryRunner.query(
      `ALTER TYPE "payments_status_enum" RENAME TO "payments_status_enum_new"`,
    );
    await queryRunner.query(
      `CREATE TYPE "payments_status_enum" AS ENUM('pending', 'approved', 'declined', 'cancelled')`,
    );
    await queryRunner.query(
      `ALTER TABLE "payments"
       ALTER COLUMN "status" TYPE "payments_status_enum"
       USING "status"::text::"payments_status_enum"`,
    );
    await queryRunner.query(
      `ALTER TABLE "payments"
       ALTER COLUMN "status" SET DEFAULT 'pending'::"payments_status_enum"`,
    );
    await queryRunner.query(`DROP TYPE "payments_status_enum_new"`);
  }
}
