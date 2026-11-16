/*
  Warnings:

  - You are about to drop the column `facts` on the `Conversation` table. All the data in the column will be lost.

*/
-- AlterTable
ALTER TABLE "Conversation" DROP COLUMN "facts";

-- CreateTable
CREATE TABLE "Facts" (
    "id" SERIAL NOT NULL,
    "conversationId" INTEGER NOT NULL,
    "content" TEXT,
    "embedding" DOUBLE PRECISION[],

    CONSTRAINT "Facts_pkey" PRIMARY KEY ("id")
);

-- CreateIndex
CREATE UNIQUE INDEX "Facts_id_key" ON "Facts"("id");

-- AddForeignKey
ALTER TABLE "Facts" ADD CONSTRAINT "Facts_conversationId_fkey" FOREIGN KEY ("conversationId") REFERENCES "Conversation"("id") ON DELETE RESTRICT ON UPDATE CASCADE;
