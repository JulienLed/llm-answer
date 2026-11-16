/*
  Warnings:

  - Made the column `content` on table `Facts` required. This step will fail if there are existing NULL values in that column.

*/
-- AlterTable
ALTER TABLE "Facts" ALTER COLUMN "content" SET NOT NULL;
