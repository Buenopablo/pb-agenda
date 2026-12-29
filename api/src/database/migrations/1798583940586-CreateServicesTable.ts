import { MigrationInterface, QueryRunner } from "typeorm";

export class CreateServicesTable1798583940586 implements MigrationInterface {
  name = "CreateServicesTable1798583940586";

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`CREATE EXTENSION IF NOT EXISTS "uuid-ossp"`);

    await queryRunner.query(
      `CREATE TABLE "services" (
      "id" uuid NOT NULL DEFAULT uuid_generate_v4(), 
      "name" character varying(120) NOT NULL, 
      "description" text, 
      "price" numeric(10,2) NOT NULL, 
      "duration_minutes" integer NOT NULL, 
      "active" boolean NOT NULL DEFAULT true, 
      "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), 
      "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), 
      CONSTRAINT "PK_ba2d347a3168a296416c6c5ccb2" PRIMARY KEY ("id"))`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE "services"`);
  }
}
