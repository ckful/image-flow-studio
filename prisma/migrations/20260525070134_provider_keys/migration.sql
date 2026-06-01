/*
  Warnings:

  - You are about to drop the column `apiBaseUrl` on the `Setting` table. All the data in the column will be lost.
  - You are about to drop the column `apiKeyCiphertext` on the `Setting` table. All the data in the column will be lost.
  - You are about to drop the column `apiKeyIv` on the `Setting` table. All the data in the column will be lost.
  - You are about to drop the column `apiKeyPreview` on the `Setting` table. All the data in the column will be lost.
  - You are about to drop the column `apiKeyTag` on the `Setting` table. All the data in the column will be lost.
  - You are about to drop the column `model` on the `Setting` table. All the data in the column will be lost.

*/
-- AlterTable
ALTER TABLE "Setting" DROP COLUMN "apiBaseUrl",
DROP COLUMN "apiKeyCiphertext",
DROP COLUMN "apiKeyIv",
DROP COLUMN "apiKeyPreview",
DROP COLUMN "apiKeyTag",
DROP COLUMN "model",
ADD COLUMN     "customApiBaseUrl" TEXT NOT NULL DEFAULT 'https://api.openai.com/v1',
ADD COLUMN     "customApiKeyCiphertext" TEXT,
ADD COLUMN     "customApiKeyIv" TEXT,
ADD COLUMN     "customApiKeyPreview" TEXT,
ADD COLUMN     "customApiKeyTag" TEXT,
ADD COLUMN     "volcApiKeyCiphertext" TEXT,
ADD COLUMN     "volcApiKeyIv" TEXT,
ADD COLUMN     "volcApiKeyPreview" TEXT,
ADD COLUMN     "volcApiKeyTag" TEXT;
