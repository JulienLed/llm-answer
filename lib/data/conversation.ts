import "server-only";
import { prisma } from "../prisma";
import { defaultContext } from "../llm";
import { Prisma } from "@/app/generated/prisma/client";

type CreateOptions = { character?: string; userCharacter?: string };

//Créer une conversation

export const createConversation = async (
  userId: string,
  { character, userCharacter }: CreateOptions = {},
  db: Prisma.TransactionClient = prisma,
) => {
  const newConversation = await db.conversation.create({
    data: {
      character: character || defaultContext.character,
      user_character: userCharacter || defaultContext.user_character,
      rules: defaultContext.rules,
      userId: userId,
    },
  });
  return newConversation;
};

//Remplacer la conversation au changement de la description du character du user
export const replaceConversation = async (
  userId: string,
  conversationId: number,
  { character, userCharacter }: CreateOptions = {},
) => {
  const newConversation = await prisma.$transaction(async (tx) => {
    await tx.conversation.deleteMany({ where: { id: conversationId } });
    return await createConversation(
      userId,
      { character: character, userCharacter: userCharacter },
      tx,
    );
  });
  return newConversation;
};
