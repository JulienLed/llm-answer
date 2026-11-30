/*
  Warnings:

  - Added the required column `user_character` to the `Conversation` table without a default value. This is not possible if the table is not empty.

*/
-- AlterTable
ALTER TABLE "Conversation" ADD COLUMN     "user_character" TEXT NOT NULL;
