"use client";

import { z } from "zod";
import { useRouter } from "next/navigation";
import { zodResolver } from "@hookform/resolvers/zod";
import { useForm } from "react-hook-form";

import useAuth from "@hooks/useAuth";
import SignInFormSchema from "@/validations/signIn";
import AuthSubmit from "@atoms/AuthSubmit";
import AuthField from "@molecules/AuthField";
import PasswordField from "@molecules/AuthField/passwordField";
import AuthShell from "@organisms/AuthShell";
import { errorToast } from "@/hooks/useAppToast";

type SignInForm = z.infer<typeof SignInFormSchema>;

export default function LoginPage() {
  const { loginWithInternalService, loading, redefinePassword } = useAuth();

  const router = useRouter();

  const {
    handleSubmit,
    register,
    formState: { errors },
    watch
  } = useForm<SignInForm>({
    mode: "all",
    criteriaMode: "all",
    resolver: zodResolver(SignInFormSchema)
  });

  const email = watch().email;

  const handleSubmitForm = async (data: SignInForm) => {
    const { error } = await loginWithInternalService(data.email, data.password);
    if (!error) {
      router.push("/dashboard");
    }
  };

  return (
    <AuthShell
      title="Sistema inteligente de coleta de resíduos sólidos urbanos"
      description="Entre para acompanhar rotas, avisos e pedidos de retirada."
    >
      <form
        noValidate
        onSubmit={handleSubmit(handleSubmitForm)}
        className="flex flex-col gap-5"
      >
        <h2 className="font-unbounded text-xl font-medium text-brand-paper">
          Entrar no painel
        </h2>

        <AuthField
          id="email"
          label="E-mail"
          type="email"
          inputMode="email"
          autoComplete="email"
          placeholder="voce@prefeitura.gov.br"
          error={errors.email?.message && String(errors.email.message)}
          register={register("email")}
        />

        <PasswordField
          id="password"
          label="Senha"
          autoComplete="current-password"
          placeholder="Digite sua senha"
          error={errors.password?.message && String(errors.password.message)}
          register={register("password")}
        />

        <button
          type="button"
          onClick={() => {
            if (email) {
              redefinePassword(email);
            } else {
              errorToast("Preencha o campo de e-mail.");
            }
          }}
          className="-mt-4 min-h-11 self-start rounded text-[15px] text-brand-mint underline underline-offset-4 outline-none hover:text-white-900 focus-visible:ring-4 focus-visible:ring-brand-mint/50"
        >
          Esqueci minha senha
        </button>

        <AuthSubmit loading={loading.loginWithInternalService}>
          Entrar
        </AuthSubmit>
      </form>
    </AuthShell>
  );
}
