import { MigrationInterface, QueryRunner } from "typeorm";

export class AddCustomerAddressFields1798594979939 implements MigrationInterface {
    name = 'AddCustomerAddressFields1798594979939'

    public async up(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "customers" ADD "street" character varying(150)`);
        await queryRunner.query(`ALTER TABLE "customers" ADD "number" character varying(20)`);
        await queryRunner.query(`ALTER TABLE "customers" ADD "complement" character varying(100)`);
        await queryRunner.query(`ALTER TABLE "customers" ADD "neighborhood" character varying(100)`);
        await queryRunner.query(`ALTER TABLE "customers" ADD "city" character varying(100)`);
        await queryRunner.query(`ALTER TABLE "customers" ADD "state" character varying(2)`);
        await queryRunner.query(`ALTER TABLE "customers" ADD "zip_code" character varying(9)`);
    }

    public async down(queryRunner: QueryRunner): Promise<void> {
        await queryRunner.query(`ALTER TABLE "customers" DROP COLUMN "zip_code"`);
        await queryRunner.query(`ALTER TABLE "customers" DROP COLUMN "state"`);
        await queryRunner.query(`ALTER TABLE "customers" DROP COLUMN "city"`);
        await queryRunner.query(`ALTER TABLE "customers" DROP COLUMN "neighborhood"`);
        await queryRunner.query(`ALTER TABLE "customers" DROP COLUMN "complement"`);
        await queryRunner.query(`ALTER TABLE "customers" DROP COLUMN "number"`);
        await queryRunner.query(`ALTER TABLE "customers" DROP COLUMN "street"`);
    }

}
