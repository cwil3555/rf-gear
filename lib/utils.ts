import { clsx, type ClassValue } from "clsx";
import type { ProfileRow } from "@/types/database";

export function cn(...inputs: ClassValue[]) {
  return clsx(inputs);
}

export function memberById(members: ProfileRow[], id: string | null | undefined) {
  if (!id) return null;
  return members.find((member) => member.id === id) ?? null;
}
