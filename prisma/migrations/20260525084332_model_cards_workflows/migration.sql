/*
  Warnings:

  - You are about to drop the column `customModels` on the `Setting` table. All the data in the column will be lost.

*/
-- AlterTable
ALTER TABLE "Setting" DROP COLUMN "customModels",
ADD COLUMN     "modelCards" JSONB,
ADD COLUMN     "workflows" JSONB;
