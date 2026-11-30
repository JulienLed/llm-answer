"use server";

import { getEmbeddingsByAI, getFactsByAI } from "@/lib/Ai-Provider/ai";
import { getConversation } from "./conversation-actions";
import { getMessages } from "./messages-actions";
import { prisma } from "@/lib/prisma";
import { cosineSimilarity } from "@/utils/embeddingsSimilarity";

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
