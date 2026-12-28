"use client";

import React, { useState } from "react";

import Button from "@atoms/Button/button";
import InputField from "@molecules/InputField/inputField";
import PermissionGrid from "@molecules/PermissionGrid/permissionGrid";
import type {
  CityMember,
  GrantableAccess,
  MemberAccessInput
} from "@/store/services/cityMembers";
import { errorToast } from "@/hooks/useAppToast";

export type MemberFormValues = MemberAccessInput & {
  name: string;
  email: string;
};

type MemberFormProps = {
  /** Sem membro, o formulário é um convite. */
  member?: CityMember;
  access: GrantableAccess;
  isSaving: boolean;
  onSubmit: (values: MemberFormValues) => void;
  onCancel: () => void;
};

const toggle = (list: string[], item: string) =>
  list.includes(item) ? list.filter((i) => i !== item) : [...list, item];

export default function MemberForm({
  member,
  access,
  isSaving,
  onSubmit,
  onCancel
}: MemberFormProps) {
  const [name, setName] = useState(member?.name ?? "");
  const [email, setEmail] = useState(member?.email ?? "");
  const [profile, setProfile] = useState(member?.profile ?? "");
  const [extras, setExtras] = useState(member?.extraPermissions ?? []);
  const [revoked, setRevoked] = useState(member?.revokedPermissions ?? []);
  const [showPermissions, setShowPermissions] = useState(
    extras.length + revoked.length > 0
  );

  // Quem edita só recebe os perfis que pode conceder; o atual da pessoa pode não estar entre eles.
  const selectedProfile = access.profiles.find((item) => item.key === profile);
  const profilePermissions = selectedProfile?.permissions ?? [];

  const isChecked = (key: string) =>
    profilePermissions.includes(key)
      ? !revoked.includes(key)
      : extras.includes(key);

  function chooseProfile(key: string) {
    setProfile(key);
    // Os ajustes eram relativos ao perfil anterior.
    setExtras([]);
    setRevoked([]);
  }

  function togglePermission(key: string) {
    if (profilePermissions.includes(key)) {
      setRevoked((current) => toggle(current, key));
    } else {
      setExtras((current) => toggle(current, key));
    }
  }

  function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    if (!name.trim() || !email.trim() || !profile) {
      errorToast("Informe nome, e-mail e perfil de acesso.");
      return;
    }
    onSubmit({
      name: name.trim(),
      email: email.trim(),
      profile,
      extraPermissions: extras,
      revokedPermissions: revoked
    });
  }

  return (
    <form
      onSubmit={handleSubmit}
      aria-label={member ? `Editar ${member.name}` : "Convidar pessoa"}
      className="mb-10 flex max-w-3xl flex-col gap-4 rounded-lg border border-greenBlue-400 bg-white-1000 p-6"
    >
      <InputField
        label="Nome"
        placeholder="Nome da pessoa"
        name="memberName"
        value={name}
        onChange={(event) => setName(event.target.value)}
      />
      <InputField
        label="E-mail"
        placeholder="pessoa@prefeitura.gov.br"
        type="email"
        name="memberEmail"
        value={email}
        onChange={(event) => setEmail(event.target.value)}
        disabled={Boolean(member)}
      />
      {!member && (
        <p className="-mt-3 text-sm text-greenDark-800">
          A pessoa recebe um link, válido por 48 horas, para criar a própria
          senha. Quem já usa o aplicativo como cidadão precisa de outro e-mail.
        </p>
      )}

      <fieldset>
        <legend className="mb-2 font-medium text-greenDark-800">
          Perfil de acesso
        </legend>
        <div className="grid gap-3 sm:grid-cols-2">
          {access.profiles.map((item) => (
            <label
              key={item.key}
              className={`flex cursor-pointer gap-3 rounded-lg border p-4 transition ${
                item.key === profile
                  ? "border-greenBlue-800 bg-greenAqua-200"
                  : "border-greenBlue-400 hover:border-greenBlue-800"
              }`}
            >
              <input
                type="radio"
                name="memberProfile"
                checked={item.key === profile}
                onChange={() => chooseProfile(item.key)}
                className="mt-1 h-4 w-4 accent-greenBlue-800"
              />
              <span>
                <span className="block text-sm font-semibold text-greenBlue-1000">
                  {item.name}
                </span>
                <span className="mt-1 block text-xs text-greenDark-800">
                  {item.description}
                </span>
              </span>
            </label>
          ))}
        </div>
      </fieldset>

      {profile && !selectedProfile && (
        <p className="text-sm text-greenDark-800">
          Você não pode ajustar o perfil atual desta pessoa. Escolha outro para
          mudar o acesso dela.
        </p>
      )}
      {selectedProfile && (
        <div>
          <Button
            variant="ghost"
            buttonType="button"
            className="w-fit px-0"
            onClick={() => setShowPermissions((current) => !current)}
          >
            {showPermissions ? "Ocultar ajustes" : "Ajustar permissões"}
          </Button>
          {showPermissions && (
            <PermissionGrid
              permissions={access.permissions}
              isChecked={isChecked}
              onToggle={togglePermission}
            />
          )}
        </div>
      )}

      <div className="flex gap-3">
        <Button buttonType="submit" className="w-fit" loading={isSaving}>
          {member ? "Salvar" : "Enviar convite"}
        </Button>
        <Button
          variant="outline"
          buttonType="button"
          className="w-fit"
          onClick={onCancel}
        >
          Cancelar
        </Button>
      </div>
    </form>
  );
}
