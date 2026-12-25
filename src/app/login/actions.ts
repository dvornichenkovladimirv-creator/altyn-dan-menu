"use server";

import { redirect } from "next/navigation";
import { headers } from "next/headers";
import { createClient } from "@/lib/supabase/server";

export type AuthState = { error?: string; notice?: string; email?: string };

const MESSAGES: Record<string, string> = {
  invalid_credentials: "Неверная почта или пароль",
  email_not_confirmed: "Почта не подтверждена — перейдите по ссылке из письма",
  user_already_exists: "Аккаунт с такой почтой уже есть — войдите",
  weak_password: "Пароль слишком простой, нужно не меньше 8 символов",
  over_email_send_rate_limit: "Слишком много попыток, повторите через минуту",
};

export async function authenticate(_prev: AuthState, formData: FormData): Promise<AuthState> {
  const email = String(formData.get("email") ?? "").trim();
  const password = String(formData.get("password") ?? "");
  const mode = formData.get("mode") === "signup" ? "signup" : "signin";

  if (!email || !password) return { error: "Введите почту и пароль", email };
  if (mode === "signup" && password.length < 8)
    return { error: "Пароль должен быть не короче 8 символов", email };

  const supabase = await createClient();

  if (mode === "signin") {
    const { error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) return { error: MESSAGES[error.code ?? ""] ?? "Не удалось войти, попробуйте ещё раз", email };
    redirect("/");
  }

  const origin = (await headers()).get("origin") ?? "";
  const { data, error } = await supabase.auth.signUp({
    email,
    password,
    options: { emailRedirectTo: `${origin}/auth/callback` },
  });
  if (error) return { error: MESSAGES[error.code ?? ""] ?? "Не удалось создать аккаунт", email };
  if (data.session) redirect("/");
  // Supabase не раскрывает, занята ли почта: для существующего аккаунта identities пуст.
  if (data.user && data.user.identities?.length === 0)
    return { error: MESSAGES.user_already_exists, email };
  return { notice: "Мы отправили письмо со ссылкой для подтверждения. Откройте её и войдите.", email };
}

export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/login");
}
