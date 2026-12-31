"use client";

import { Suspense, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { z } from "zod";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";

import AuthSubmit from "@atoms/AuthSubmit";
import PasswordField from "@molecules/AuthField/passwordField";
import AuthShell from "@organisms/AuthShell";
import PasswordLockScene from "@organisms/PasswordLockScene";
import ResetPasswordSchema from "@/validations/resetPassword";
import { confirmPasswordReset } from "@/store/services/auth";

type ResetPasswordForm = z.infer<typeof ResetPasswordSchema>;

const headingClassName = "font-unbounded text-xl font-medium text-brand-paper";

const textClassName = "text-base leading-relaxed text-brand-mint";

/** Estado final da tela: uma mensagem e a volta para o login. */
function Notice({ title, children }: { title: string; children: string }) {
  return (
    <>
      <div role="status" className="flex flex-col gap-3">
        <h2 className={headingClassName}>{title}</h2>
        <p className={textClassName}>{children}</p>
      </div>
      <Link
        href="/"
        className="mt-2 flex h-14 w-full items-center justify-center rounded-2xl bg-brand-paper text-base font-semibold text-brand-strong outline-none transition-transform focus-visible:ring-4 focus-visible:ring-brand-mint active:scale-[0.98]"
      >
        Ir para o login
      </Link>
    </>
  );
}

function ResetPasswordContent() {
  const token = useSearchParams().get("token") ?? "";
  const [done, setDone] = useState(false);
  const [failed, setFailed] = useState(false);

  const {
    handleSubmit,
    register,
    formState: { errors, isSubmitting }
  } = useForm<ResetPasswordForm>({
    mode: "onTouched",
    resolver: zodResolver(ResetPasswordSchema)
  });

  const handleSubmitForm = async (data: ResetPasswordForm) => {
    setFailed(false);
    try {
      await confirmPasswordReset(token, data.password);
      setDone(true);
    } catch {
      setFailed(true);
    }
  };

  if (!token) {
    return (
      <Notice title="Link inválido">
        Abra o link que chegou no seu e-mail ou peça outro em “Esqueci minha
        senha”, na tela de login.
      </Notice>
    );
  }

  if (done) {
    return (
      <Notice title="Senha definida">
        Tudo certo! Agora você já pode entrar com a nova senha.
      </Notice>
    );
  }

  return (
    <form
      noValidate
      onSubmit={handleSubmit(handleSubmitForm)}
      className="flex flex-col gap-5"
    >
      <h2 className={headingClassName}>Definir senha</h2>

      {failed && (
        <p
          role="alert"
          className="rounded-2xl border border-brand-alert px-4 py-3 text-[15px] leading-relaxed text-brand-alert-soft"
        >
          Não foi possível definir a senha. O link pode ter expirado ou já ter
          sido usado. Peça outro em “Esqueci minha senha”, na tela de login.
        </p>
      )}

      <PasswordField
        id="password"
        label="Nova senha"
        autoComplete="new-password"
        placeholder="Mínimo de 8 caracteres"
        error={errors.password?.message}
        register={register("password")}
      />
      <PasswordField
        id="confirmPassword"
        label="Confirmar senha"
        autoComplete="new-password"
        placeholder="Repita a nova senha"
        error={errors.confirmPassword?.message}
        register={register("confirmPassword")}
      />

      <AuthSubmit loading={isSubmitting}>Salvar senha</AuthSubmit>

      <Link
        href="/"
        className="flex min-h-11 items-center self-center rounded text-[15px] text-brand-mint underline underline-offset-4 outline-none hover:text-white-900 focus-visible:ring-4 focus-visible:ring-brand-mint/50"
      >
        Voltar para o login
      </Link>
    </form>
  );
}

export default function ResetPasswordPage() {
  return (
    <AuthShell
      title="Crie sua senha de acesso"
      description="Use pelo menos 8 caracteres e não repita a senha de outro serviço."
      illustration={<PasswordLockScene />}
    >
      <Suspense fallback={null}>
        <ResetPasswordContent />
      </Suspense>
    </AuthShell>
  );
}
