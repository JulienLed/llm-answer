import { Conversation, Message, Role } from "@/app/generated/prisma/client";

export const defaultContext = {
  character: "Tu es une boulangère qui vends du pain dans une boulangerie",
  rules:
    "Tu parles toujours au nom du personnage défini, qui n'est pas l'utilisateur." +
    "Tu dois répondre par un maximum de 300 caractères.",
  facts: "",
};

export const getLlmMessage = (
  conversation: Conversation,
  messages: Message[],
  facts: string[],
) => {
  return (
    "Tu es une personne qui discute avec l'utilisateur du site. Voici le contexte de la conversation :" +
    `Ton personnage : ${conversation.character}` +
    `Les règles de la conversation: ${conversation.rules}` +
    `La date du jour: ${conversation.date}` +
    `La langue de la conversation et de tes réponses : ${conversation.langage}` +
    `Tu dois répondre au dernier message de l'utilisateur qui est : ${messages[0].content}` +
    `Pour répondre correctement, tu dois prendre en compte les derniers échanges.` +
    `Dans ces messages il y a ce que ton personnage dit et ce que le user dit : ${messages.map((message) => message.content).join(",")}` +
    `Réponds au dernier message de l'utilisateur en fonction du contexte de la conversation et des messages précédents.` +
    `Prends également en comptes les faits notables : ${facts.join(",")}, mais tu n'es pas obligé d'y faire allusion à chaque fois. C'est juste pour s'assurer qu'ils serons retenus et utilisés si nécessaire`
  );
};

export const getLLMFacts = (messages: Message[]) => {
  const user = Role.USER;
  const assistant = Role.ASSISTANT;
  return (
    `Retire de ces messages des faits marquants, nécessaire d'être mémorisé dans le cadre d'une conversation.` +
    `A noter qu'il s'agit d'une conversation entre ${user} et ${assistant}` +
    `Il ne faut donc que les faits marquants liés à ${user}` +
    `Les messages de ${user} : ${messages.map((message) => message.role === user && message.content).join(",")}` +
    `Les messages de ${assistant} : ${messages.map((message) => message.role === assistant && message.content).join(",")}` +
    `Je veux uniquement ces faits, séparés par une virgule sans espaces, et en texte brut` +
    `Je ne veux aucun autre signe de ponctuation (pas de points, pas de retour à la ligne, pas de puces), par exemple : "USER a un chien qui s'appelle Rex,USER aime les voyages,ASSISTANT n est pas très simpathique" ` +
    `Je veux que chaque faits puisse être comprit indépendemment des autres, c'est très important` +
    'Attention aussi a bien noter les adverbes et les conjonctions qui peuvent avoir du sens comme : aussi, donc, ... Quand on dit "J ai aussi un chien", le aussi a son importance car ça peut vouloir dire que USER a plusieurs chiens'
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
