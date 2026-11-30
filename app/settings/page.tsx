"use client";

import {
  getCharacter,
  updateCharacter,
} from "@/actions/datas/character-actions";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { Spinner } from "@/components/ui/spinner";
import { Textarea } from "@/components/ui/textarea";
import { redirect } from "next/navigation";
import { ChangeEvent, useEffect, useState, useTransition } from "react";
import { toast } from "sonner";

export default function Page() {
  const [characterValue, setCharacterValue] = useState<string>("");
  const [isPendingCharacter, startTransitionCharacter] = useTransition();

  const [userCharacterValue, setUserCharacterValue] = useState<string>("");
  const [isPendingUserCharacter, startTransitionUserCharacter] =
    useTransition();

  useEffect(() => {
    startTransitionCharacter(async () => {
      const character = await getCharacter("character");

      if (!character.success) {
        toast.error(`Erreur: ${character.error}`);
        redirect("/");
      }
      setCharacterValue(character.data);
    });
  }, []);

  useEffect(() => {
    startTransitionUserCharacter(async () => {
      const character = await getCharacter("userCharacter");

      if (!character.success) {
        toast.error(`Erreur: ${character.data}`);
        redirect("/");
      }
      setUserCharacterValue(character.data);
    });
  }, []);

  const handleOnClick = (e: React.MouseEvent<HTMLButtonElement>) => {
    const target = e.currentTarget;
    if (target.id === "character-btn") {
      startTransitionCharacter(async () => {
        const response = await updateCharacter("character", characterValue);
        if (!response.success) {
          toast.error(`Erreur: ${response.data}`);
          return;
        } else {
          toast.success(response.data);
        }
      });
    } else if (target.id === "user-character-btn") {
      startTransitionUserCharacter(async () => {
        const response = await updateCharacter(
          "userCharacter",
          userCharacterValue,
        );
        if (!response.success) {
          toast.error(`Erreur: ${response.data}`);
          return;
        } else {
          toast.success(response.data);
        }
      });
    }
  };

  const handleOnChange = (e: ChangeEvent<HTMLTextAreaElement>) => {
    const target = e.currentTarget;
    const targetValue = e.target.value;
    if (target.id === "character-input") {
      setCharacterValue(targetValue);
    } else if (target.id === "user-character-input") {
      setUserCharacterValue(targetValue);
    }
  };

  return (
    <div>
      <h1 className="text-center font-semibold text-xl">
        Modifier les caractéristiques de votre interlocuteur
      </h1>
      <div className="flex flex-col gap-5 mx-auto mt-20 items-center w-[80%]">
        <Card className="w-full">
          <CardHeader>
            <CardTitle>Conversation</CardTitle>
            <CardDescription>
              Changez les paramètres de la conversation
            </CardDescription>
          </CardHeader>
          <CardContent className="flex justify-evenly items-center gap-5">
            <Card className="flex flex-col">
              <CardHeader>
                <CardTitle>Le personnage IA</CardTitle>
              </CardHeader>
              <CardContent className="flex flex-col gap-5">
                <Textarea
                  id="character-input"
                  placeholder="Une boulangère qui vend du pain..."
                  value={characterValue}
                  onChange={handleOnChange}
                  className="w-md resize-y"
                />
                <Button
                  id="character-btn"
                  onClick={handleOnClick}
                  className="w-fit"
                >
                  {isPendingCharacter ? <Spinner /> : "Sauvegarder"}
                </Button>
              </CardContent>
            </Card>
            <Card className="flex flex-col">
              <CardHeader>
                <CardTitle>Votre personnage</CardTitle>
              </CardHeader>
              <CardContent className="flex flex-col gap-5">
                <Textarea
                  id="user-character-input"
                  placeholder="Je suis un jeune homme..."
                  value={userCharacterValue}
                  onChange={handleOnChange}
                  className="w-md resize-y"
                />
                <Button
                  id="user-character-btn"
                  onClick={handleOnClick}
                  className="w-fit"
                >
                  {isPendingUserCharacter ? <Spinner /> : "Sauvegarder"}
                </Button>
              </CardContent>
            </Card>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
