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
