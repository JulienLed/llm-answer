"use server";

import { requireUser } from "@/lib/data/requireUser";
import { getConversation } from "./conversation-actions";
import { replaceConversation } from "@/lib/data/conversation";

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
