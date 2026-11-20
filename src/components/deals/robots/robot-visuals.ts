import { Bell, ListTodo, Mail, MessageCircle, Repeat, UserRound, type LucideIcon } from "lucide-react";
import type { RobotKind } from "./robot-model";

export const KIND_ICONS: Record<RobotKind, LucideIcon> = {
  task: ListTodo,
  notify: Bell,
  whatsapp: MessageCircle,
  email: Mail,
  owner: UserRound,
  repeat: Repeat,
};
