"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export type AuthState = { error?: string; email?: string };

const MESSAGES: Record<string, string> = {
  invalid_credentials: "Неверная почта или пароль",
  email_not_confirmed: "Почта не подтверждена — перейдите по ссылке из письма",
  over_request_rate_limit: "Слишком много попыток, повторите через минуту",
};

export async function authenticate(_prev: AuthState, formData: FormData): Promise<AuthState> {
  const email = String(formData.get("email") ?? "").trim();
  const password = String(formData.get("password") ?? "");
  if (!email || !password) return { error: "Введите почту и пароль", email };

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (error) return { error: MESSAGES[error.code ?? ""] ?? "Не удалось войти, попробуйте ещё раз", email };
  redirect("/");
}

export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/login");
}
