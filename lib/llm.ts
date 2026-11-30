import { Conversation, Message } from "@/app/generated/prisma/client";

export const defaultContext = {
  character: "Tu es une boulangère qui vends du pain dans une boulangerie",
  user_character: "Un jeune homme dont on ne connait rien",
  rules:
    "Tu parles toujours au nom du personnage défini, qui n'est pas l'utilisateur. \n" +
    `La conversation est en cours et continue après chacune de tes réponses : l'utilisateur va te répondre. \n` +
    "Tu ne parles qu'en ton nom : tu ne décris jamais les gestes, les pensées ou les actions de l'utilisateur, et tu ne parles jamais à sa place. \n" +
    "Tu vouvoies toujours l'utilisateur. N'utilise jamais d'écriture inclusive comme \"cher(e)\" ou \"ami(e)\" : utilise son prénom s'il l'a donné. \n" +
    "Tu dois répondre par un maximum de 5 phrases. \n" +
    "Au niveau du format de réponse : \n" +
    "- Gestes, ton de voix, actions : uniquement ceux de ton personnage, à la 3e personne, en *italique*. Exemple : *Elle sourit.* \n" +
    "- Mots importants : en **gras**, avec parcimonie. \n",
  facts: "",
};

export const getConversationRules = (conversation: Conversation) => {
  return (
    "Tu es une personne qui discute avec l'utilisateur du site. Voici le contexte de la conversation : \n" +
    `Ton personnage : ${conversation.character} \n` +
    `Le personnage de l'utilisateur : ${conversation.user_character}` +
    `Les règles strictes de la conversation: ${conversation.rules} \n` +
    `La date du jour: ${conversation.date} \n` +
    `La langue de la conversation et de tes réponses : ${conversation.langage} \n`
  );
};

export const getLlmMessage = (facts: string[]) => {
  return (
    `Réponds au dernier message de l'utilisateur en fonction du contexte de la conversation et des messages précédents. \n` +
    `Prends également en comptes les faits notables : ${facts.join("\n")} \n` +
    `Mais tu n'es pas obligé d'y faire allusion à chaque fois. C'est juste pour s'assurer qu'ils serons retenus et utilisés si nécessaire`
  );
};

export const getLLMFacts = (messages: Message[]) => {
  const conversation = messages
    .map((message) => `${message.role} : ${message.content}`)
    .join("\n");

  return (
    `Voici une conversation entre USER et ASSISTANT, dans l'ordre :\n${conversation}\n\n` +
    `Extrais uniquement les faits marquants qui concernent USER, à mémoriser pour la suite. \n` +
    `Ignore ce que dit ASSISTANT, sauf pour comprendre le contexte. \n` +
    `Chaque fait doit commencer par "USER" et être compréhensible seul. \n` +
    `Garde les mots qui changent le sens, comme "aussi" : "USER a aussi un chien" n'est pas "USER a un chien". \n` +
    `Réponds uniquement en JSON : {"facts": ["USER a un chien qui s'appelle Rex", "USER parle anglais, néerlandais et
  allemand"]}. \n` +
    `S'il n'y a aucun fait, réponds {"facts": []}.`
  );
};

export const getLLMFixGreyZone = (newFact: string, oldFact: string) => {
  return (
    `Vérifie si ces deux informations sont les mêmes, différentes ou si l'une remplace l'autre` +
    `La nouvelle information est : ${newFact} et l'ancienne est : ${oldFact}.` +
    `Je veux une réponse en JSON strictement : {"status": "ADD" | "UPDATE" | "IGNORE"}` +
    `"ADD" si différentes, "UPDATE" si la nouvelle remplace l'ancienne, et "IGNORE" s'il s'agit de la même information. `
  );
};
