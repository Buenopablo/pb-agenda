import { MigrationInterface, QueryRunner } from "typeorm";

export class CreateCustomersTable1798589540206 implements MigrationInterface {
  name = "CreateCustomersTable1798589540206";

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(
      `CREATE TABLE "customers" (
      "id" uuid NOT NULL DEFAULT uuid_generate_v4(), 
      "name" character varying(120) NOT NULL,
       "email" character varying(150) NOT NULL, 
       "phone" character varying(20) NOT NULL, 
       "created_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "updated_at" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(), 
        CONSTRAINT "UQ_8536b8b85c06969f84f0c098b03" UNIQUE ("email"), 
        CONSTRAINT "PK_133ec679a801fab5e070f73d3ea" PRIMARY KEY ("id"))`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE "customers"`);
  }
}
