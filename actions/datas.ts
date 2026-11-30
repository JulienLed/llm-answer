"use server";

import { prisma } from "../lib/prisma";
import { cosineSimilarity } from "@/utils/embeddingsSimilarity";
import {
  getEmbeddingsByAI,
  getFactsByAI,
  GetLLMAnswer,
} from "@/lib/Ai-Provider/ai";
import { requireUser } from "@/lib/data/requireUser";
import { createConversation } from "@/lib/data/conversation";
import { replaceConversation } from "@/lib/data/conversation";
import { defaultContext } from "@/lib/llm";
import { getFacts } from "@/lib/data/fact";

//CHARACTER
type CharacterType = "character" | "userCharacter";

export const getCharacter = async (characterType: CharacterType) => {
  const conversation = await getConversation();
  if (!conversation.success)
    return { success: false as const, error: conversation.error };

  try {
    switch (characterType) {
      case "character":
        return { success: true as const, data: conversation.data.character };
      case "userCharacter":
        return {
          success: true as const,
          data: conversation.data.user_character,
        };
      default:
        return {
          success: false as const,
          error: "Ce type de character n'existe pas",
        };
    }
  } catch (error) {
    console.error("getCharacter: ", error);
    return { success: false as const, error: "Il y a eu une erreur" };
  }
};

export const updateCharacter = async (
  characterType: CharacterType,
  characterDescription: unknown,
) => {
  const user = await requireUser();

  if (typeof characterDescription != "string")
    return { success: false as const, error: "Description incorrecte" };

  try {
    const conversation = await getConversation();
    if (!conversation.success)
      return { success: false as const, error: conversation.error };

    await replaceConversation(user.id, conversation.data.id, {
      character:
        characterType === "character"
          ? characterDescription
          : conversation.data.character,
      userCharacter:
        characterType === "userCharacter"
          ? characterDescription
          : conversation.data.user_character,
    });
    return { success: true as const, data: "Personnage modifié" };
  } catch (error) {
    console.error("updateCharacter :", error);
    return { success: false as const, error: "Il y a eu une erreur" };
  }
};

//CONVERSATION

export const getConversation = async () => {
  const user = await requireUser();

  try {
    //Vérifier la conversation existente
    const conversation = await prisma.conversation.findUnique({
      where: {
        userId: user.id,
      },
    });

    //Si pas de conversation, en créer une nouvelle
    if (!conversation) {
      const newConversation = await createConversation(user.id, {
        character: defaultContext.character,
        userCharacter: defaultContext.user_character,
      });
      return { success: true as const, data: newConversation };
    } else {
      return { success: true as const, data: conversation };
    }
  } catch (error) {
    console.error("getConversation: ", error);
    return { success: false as const, error: "Erreur" };
  }
};

export const deleteConversation = async () => {
  const conversation = await getConversation();

  if (!conversation.success)
    return { success: false as const, error: conversation.error };

  try {
    const deleted = await prisma.conversation.deleteMany({
      where: { id: conversation.data.id },
    });
    return { success: true as const, data: deleted };
  } catch (error) {
    console.error(error);
    return { success: false as const, error: "Il y a eu une erreur" };
  }
};

//MESSAGE

//On récupère tout les messages (user et llm).
export const getMessages = async () => {
  await requireUser();

  const conversation = await getConversation();
  if (!conversation.success)
    return { success: false as const, error: conversation.error };

  try {
    const messages = await prisma.message.findMany({
      where: {
        conversationId: conversation.data.id,
      },
      orderBy: {
        createdAt: "desc",
      },
      take: 20,
    });
    return { success: true as const, data: messages.reverse() };
  } catch (error) {
    console.error("getMessages :", error);
    return { success: false as const, error: "Il y a eu une erreure" };
  }
};

//On sauvegarde le message du User.
export const saveUserMessage = async (inputUser: string) => {
  if (typeof inputUser !== "string" || !inputUser.trim())
    return { success: false as const, error: "Message vide" };

  const conversation = await getConversation();

  if (!conversation.success)
    return { success: false as const, error: "Il y a eu une erreur" };

  try {
    const response = await prisma.message.create({
      data: {
        role: "USER",
        content: inputUser,
        conversationId: conversation.data.id,
      },
    });
    return { success: true as const, data: response };
  } catch (error) {
    console.error("saveUserMessage :", error);
    return { success: false as const, error: "Il y a eu une erreur" };
  }
};

//On sauvegarde la réponse du llm.
export const saveLLMMessage = async (input: string) => {
  if (typeof input !== "string" || !input.trim())
    return { success: false as const, error: "Message vide" };

  const conversation = await getConversation();

  if (!conversation.success)
    return { success: false as const, error: "Il y a eu une erreur" };

  const messages = await getMessages();

  if (!messages.success)
    return { success: false as const, error: messages.error };

  try {
    const facts = await getFacts(input, conversation.data.id);

    const message = await GetLLMAnswer(conversation.data, messages.data, facts);

    const response = await prisma.message.create({
      data: {
        role: "ASSISTANT",
        content: message,
        conversationId: conversation.data.id,
      },
    });

    return { success: true as const, data: response };
  } catch (error) {
    console.error("saveLLMMessage :", error);
    return { success: false as const, error: "Il y a eu une erreur" };
  }
};

//FACTS

//On update les faits remarquables
export const updateFacts = async () => {
  const conversation = await getConversation();

  if (!conversation.success)
    return { success: false as const, error: "Il y a eu une erreur" };
  const messages = await getMessages();

  if (!messages.success)
    return { success: false as const, error: messages.data };

  try {
    const factsToCheck = await getFactsByAI(messages.data);

    const actualFacts = await prisma.facts.findMany({
      where: {
        conversationId: conversation.data.id,
      },
      select: {
        id: true,
        embedding: true,
        content: true,
      },
    });

    const embeddingsResults = await getEmbeddingsByAI(factsToCheck);

    for (let i = 0; i < embeddingsResults.length; i++) {
      const embedding = embeddingsResults[i];

      let bestScore = 0;
      let bestFact = null;

      for (let fact of actualFacts) {
        const score = cosineSimilarity(embedding, fact.embedding);
        if (score > bestScore) {
          bestScore = score;
          bestFact = fact;
        }
      }

      if (bestScore < 0.8) {
        await prisma.facts.create({
          data: {
            conversationId: conversation.data.id,
            content: factsToCheck[i],
            embedding: embedding,
          },
        });

        //A RAJOUTER SI PAS DE RATE LIMIT
        // } else if (bestScore < 0.95 && bestFact) {
        //   const response = await getFactStatusFromGreyZone(
        //     factsToCheck.data[i],
        //     bestFact.content,
        //   );
        //   if (!response.success) return { success: false, data: response.data };
        //   const greyZoneStatus = response.data;
        //   switch (greyZoneStatus.status) {
        //     case "ADD":
        //       await prisma.facts.create({
        //         data: {
        //           conversationId: conversation.data.id,
        //           content: factsToCheck.data[i],
        //           embedding: embedding,
        //         },
        //       });
        //       break;
        //     case "UPDATE":
        //       await prisma.facts.update({
        //         where: {
        //           id: bestFact.id,
        //         },
        //         data: {
        //           conversationId: conversation.data.id,
        //           content: factsToCheck.data[i],
        //           embedding: embedding,
        //         },
        //       });
        //       break;
        //     default:
        //       return;
        //   }
      }
    }
    return { success: true as const, data: "Faits mis à jour" };
  } catch (error) {
    console.error(error);
    return { success: false as const, error: "Il y a eu une erreur" };
  }
};
