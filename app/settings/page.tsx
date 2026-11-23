"use client";

import { getCharacter, updateCharacter } from "@/actions/datas";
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

  useEffect(() => {
    startTransitionCharacter(async () => {
      const character = await getCharacter();

      if (!character.success) {
        toast.error(`Erreur: ${character.data}`);
        redirect("/");
      }
      setCharacterValue(character.data);
    });
  }, []);

  const handleOnClick = () => {
    startTransitionCharacter(async () => {
      const response = await updateCharacter(characterValue);
      if (!response.success) {
        toast.error(`Erreur: ${response.data}`);
        return;
      } else {
        toast.success(response.data);
      }
    });
  };

  const handleOnChange = (e: ChangeEvent<HTMLTextAreaElement>) => {
    const target = e.target;
    setCharacterValue(target.value);
  };

  return (
    <div>
      <h1 className="text-center font-semibold text-xl">
        Modifier les caractéristiques de votre interlocuteur
      </h1>
      <div className="flex flex-col gap-5 mx-auto justify-center items-center w-[40%] h-200">
        <Card>
          <CardHeader>
            <CardTitle>Personnage</CardTitle>
            <CardDescription>Changez le personnage</CardDescription>
          </CardHeader>
          <CardContent className="flex flex-col items-center gap-5">
            <Textarea
              placeholder="Une boulangère qui vend du pain..."
              value={characterValue}
              onChange={handleOnChange}
              className="w-md resize-y"
            />
            <Button onClick={handleOnClick} className="w-fit">
              {isPendingCharacter ? <Spinner /> : "Sauvegarder"}
            </Button>
          </CardContent>
        </Card>
      </div>
    </div>
  );
}
