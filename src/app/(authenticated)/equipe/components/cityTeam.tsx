"use client";

import { useState } from "react";

import Button from "@atoms/Button/button";
import LoadingComponent from "@atoms/Loading/loading";
import { Badge } from "@/components/ui/badge";
import { errorToast, successToast } from "@/hooks/useAppToast";
import {
  useCityMembers,
  useGrantableAccess,
  useInviteMember,
  useRemoveMember,
  useResendInvite,
  useUpdateMember
} from "@/hooks/queries/cityMembers/useCityMembers";
import type { CityMember } from "@/store/services/cityMembers";

import MemberForm, { MemberFormValues } from "./memberForm";
import RemoveMemberModal from "./removeMemberModal";

const PROFILE_LABELS: Record<string, string> = {
  CITY_ADMIN: "Administrador",
  CITY_OPERATOR: "Operador",
  CITY_VIEWER: "Consulta",
  CITY_INTEGRATION: "Integrações (T.I.)"
};

function MemberStatus({ member }: { member: CityMember }) {
  if (!member.active) return <Badge variant="destructive">Desativado</Badge>;
  if (member.invitePending)
    return <Badge variant="warning">Convite pendente</Badge>;
  return <Badge variant="success">Ativo</Badge>;
}

type CityTeamProps = {
  cityId: string;
  canManage: boolean;
  /** Ninguém altera o próprio acesso. */
  currentUserId: string;
};

export default function CityTeam({
  cityId,
  canManage,
  currentUserId
}: CityTeamProps) {
  const { data: members, isLoading, isError } = useCityMembers(cityId);
  const { data: access, isError: isAccessError } = useGrantableAccess(
    cityId,
    canManage
  );
  const { mutateAsync: invite, isLoading: isInviting } =
    useInviteMember(cityId);
  const { mutateAsync: update, isLoading: isUpdating } =
    useUpdateMember(cityId);
  const { mutateAsync: resend, isLoading: isResending } =
    useResendInvite(cityId);
  const { mutateAsync: remove, isLoading: isRemoving } =
    useRemoveMember(cityId);

  const [isInviteOpen, setIsInviteOpen] = useState(false);
  const [editing, setEditing] = useState<CityMember | null>(null);
  const [removing, setRemoving] = useState<CityMember | null>(null);

  /** Executa a ação e mostra o motivo quando o backend recusa. */
  async function attempt(action: () => Promise<void>) {
    try {
      await action();
    } catch (err: any) {
      errorToast(err?.message || "Não foi possível concluir. Tente de novo.");
    }
  }

  function warnInvite(sent: boolean, email: string) {
    if (sent) {
      successToast(`Convite enviado para ${email}.`);
    } else {
      errorToast("O e-mail não pôde ser enviado. Use “Reenviar convite”.");
    }
  }

  const handleInvite = (values: MemberFormValues) =>
    attempt(async () => {
      const { inviteSent } = await invite(values);
      setIsInviteOpen(false);
      warnInvite(inviteSent, values.email);
    });

  const handleUpdate = (member: CityMember, values: MemberFormValues) =>
    attempt(async () => {
      await update({
        memberId: member.id,
        input: {
          name: values.name,
          profile: values.profile,
          extraPermissions: values.extraPermissions,
          revokedPermissions: values.revokedPermissions
        }
      });
      setEditing(null);
      successToast("Acesso atualizado. Já vale para a pessoa.");
    });

  const handleToggleActive = (member: CityMember) =>
    attempt(async () => {
      await update({ memberId: member.id, input: { active: !member.active } });
      successToast(member.active ? "Acesso desativado." : "Acesso reativado.");
    });

  const handleResend = (member: CityMember) =>
    attempt(async () => {
      const { inviteSent } = await resend(member.id);
      warnInvite(inviteSent, member.email);
    });

  const handleRemove = () =>
    attempt(async () => {
      if (!removing) return;
      await remove(removing.id);
      setRemoving(null);
      successToast("Pessoa removida da equipe.");
    });

  if (isLoading) return <LoadingComponent />;
  if (isError) {
    return (
      <p role="alert" className="text-greenDark-800">
        Não foi possível carregar a equipe. Recarregue a página.
      </p>
    );
  }

  return (
    <>
      {isAccessError && (
        <p role="alert" className="mb-4 text-greenDark-800">
          Não foi possível carregar os perfis de acesso. Recarregue a página
          para convidar ou editar.
        </p>
      )}
      {canManage && !isInviteOpen && !editing && (
        <Button
          className="mb-8 w-fit"
          disabled={!access}
          onClick={() => setIsInviteOpen(true)}
        >
          Convidar pessoa
        </Button>
      )}

      {access && isInviteOpen && (
        <MemberForm
          access={access}
          isSaving={isInviting}
          onSubmit={handleInvite}
          onCancel={() => setIsInviteOpen(false)}
        />
      )}
      {access && editing && (
        <MemberForm
          key={editing.id}
          member={editing}
          access={access}
          isSaving={isUpdating}
          onSubmit={(values) => handleUpdate(editing, values)}
          onCancel={() => setEditing(null)}
        />
      )}

      {!members?.length ? (
        <p className="text-lg font-medium text-greenDark-800">
          Ninguém na equipe ainda. A conta principal continua com acesso total.
        </p>
      ) : (
        <ul className="space-y-4">
          {members.map((member) => (
            <li
              key={member.id}
              aria-label={member.name}
              className="flex flex-col gap-4 rounded-lg border border-greenBlue-400 bg-white-1000 p-4 lg:flex-row lg:items-center lg:justify-between"
            >
              <div className="min-w-0 text-greenDark-800">
                <p className="flex flex-wrap items-center gap-2 text-lg font-semibold text-greenBlue-1000">
                  {member.name}
                  <MemberStatus member={member} />
                </p>
                <p className="break-words text-sm">{member.email}</p>
                <p className="text-sm">
                  {PROFILE_LABELS[member.profile] ?? member.profile}
                  {member.extraPermissions.length +
                    member.revokedPermissions.length >
                    0 && " (com ajustes)"}
                </p>
              </div>

              {canManage && member.id !== currentUserId && (
                <div className="flex flex-wrap gap-2">
                  {member.invitePending && member.active && (
                    <Button
                      variant="secondary"
                      disabled={isResending}
                      onClick={() => handleResend(member)}
                    >
                      Reenviar convite
                    </Button>
                  )}
                  <Button
                    variant="outline"
                    disabled={!access}
                    onClick={() => {
                      setIsInviteOpen(false);
                      setEditing(member);
                    }}
                  >
                    Editar
                  </Button>
                  <Button
                    variant="outline"
                    onClick={() => handleToggleActive(member)}
                  >
                    {member.active ? "Desativar" : "Reativar"}
                  </Button>
                  <Button
                    variant="destructive"
                    onClick={() => setRemoving(member)}
                  >
                    Remover
                  </Button>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}

      <RemoveMemberModal
        cityId={cityId}
        member={removing}
        isRemoving={isRemoving}
        onConfirm={handleRemove}
        onClose={() => setRemoving(null)}
      />
    </>
  );
}
