"use client";
import {
  CreateGradebookForm,
  EditGradebookForm,
} from "@/components/gradebook-form";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";
import {
  Drawer,
  DrawerClose,
  DrawerContent,
  DrawerDescription,
  DrawerFooter,
  DrawerHeader,
  DrawerTitle,
  DrawerTrigger,
} from "@/components/ui/drawer";
import { FolderPen, FolderPlus } from "lucide-react";
import { useSession } from "next-auth/react";
import { useTranslations } from "next-intl";
import { useState } from "react";
import { isMobile } from "react-device-detect";

export function GradebookButton({ action }: { action: "create" | "edit" }) {
  const [open, setOpen] = useState<boolean>(false);
  const session = useSession();
  const t = useTranslations();

  if (session.status !== "authenticated") return null;

  if (action === "create")
    return isMobile ? (
      <Drawer repositionInputs={false} open={open} onOpenChange={setOpen}>
        <DrawerTrigger asChild>
          <Button variant={"outline"} size={"icon"}>
            <FolderPlus className="size-4" />
          </Button>
        </DrawerTrigger>
        <DrawerContent>
          <DrawerHeader className="text-left">
            <DrawerTitle>{t("gradebooks.add.title")}</DrawerTitle>
            <DrawerDescription>
              {t("gradebooks.add.description")}
            </DrawerDescription>
          </DrawerHeader>
          <CreateGradebookForm setOpen={setOpen} />
          <DrawerFooter className="pt-2">
            <DrawerClose asChild>
              <Button variant="outline">{t("actions.cancel")}</Button>
            </DrawerClose>
          </DrawerFooter>
        </DrawerContent>
      </Drawer>
    ) : (
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogTrigger asChild>
          <Button variant={"outline"} size={"icon"}>
            <FolderPlus className="size-4" />
          </Button>
        </DialogTrigger>
        <DialogContent className="sm:max-w-[425px]">
          <DialogHeader>
            <DialogTitle>{t("gradebooks.add.title")}</DialogTitle>
            <DialogDescription>
              {t("gradebooks.add.description")}
            </DialogDescription>
          </DialogHeader>
          <CreateGradebookForm setOpen={setOpen} />
        </DialogContent>
      </Dialog>
    );
  if (action === "edit")
    return isMobile ? (
      <Drawer repositionInputs={false} open={open} onOpenChange={setOpen}>
        <DrawerTrigger asChild>
          <Button size={"icon"} variant={"outline"}>
            <FolderPen className="size-4" />
          </Button>
        </DrawerTrigger>
        <DrawerContent>
          <DrawerHeader className="text-left">
            <DrawerTitle>{t("gradebooks.edit.title")}</DrawerTitle>
            <DrawerDescription>
              {t("gradebooks.edit.description")}
            </DrawerDescription>
          </DrawerHeader>
          <EditGradebookForm setOpen={setOpen} />
          <DrawerFooter className="pt-2">
            <DrawerClose asChild>
              <Button variant="outline">{t("actions.cancel")}</Button>
            </DrawerClose>
          </DrawerFooter>
        </DrawerContent>
      </Drawer>
    ) : (
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogTrigger asChild>
          <Button size={"icon"} variant={"outline"}>
            <FolderPen className="size-4" />
          </Button>
        </DialogTrigger>
        <DialogContent className="sm:max-w-[425px]">
          <DialogHeader>
            <DialogTitle>{t("gradebooks.edit.title")}</DialogTitle>
            <DialogDescription>
              {t("gradebooks.edit.description")}
            </DialogDescription>
          </DialogHeader>
          <EditGradebookForm setOpen={setOpen} />
        </DialogContent>
      </Dialog>
    );
}
