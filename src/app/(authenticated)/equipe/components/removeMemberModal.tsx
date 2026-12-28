"use client";

import Button from "@atoms/Button/button";
import LoadingComponent from "@atoms/Loading/loading";
import TransitionModal from "@molecules/TransitionModal/transitionModal";
import { useMemberApiKeys } from "@/hooks/queries/cityMembers/useCityMembers";
import type { CityMember } from "@/store/services/cityMembers";

type RemoveMemberModalProps = {
  cityId: string;
  member: CityMember | null;
  isRemoving: boolean;
  onConfirm: () => void;
  onClose: () => void;
};

/** Antes de remover, mostra as chaves que a pessoa emitiu: elas continuam funcionando. */
export default function RemoveMemberModal({
  cityId,
  member,
  isRemoving,
  onConfirm,
  onClose
}: RemoveMemberModalProps) {
  const {
    data: keys = [],
    isLoading,
    isError
  } = useMemberApiKeys(cityId, member?.id);

  return (
    <TransitionModal
      isOpen={Boolean(member)}
      setIsOpen={(open) => !open && onClose()}
      title={`Remover ${member?.name ?? ""} da equipe`}
      description="A pessoa perde o acesso na hora. Essa ação não poderá ser desfeita."
    >
      {isLoading ? (
        <LoadingComponent />
      ) : isError ? (
        <p role="alert" className="mt-4 text-sm text-error">
          Não foi possível verificar as chaves de API desta pessoa. Confira em
          Integrações antes de remover.
        </p>
      ) : (
        keys.length > 0 && (
          <div className="mt-4 rounded-lg border border-greenBlue-800 bg-greenBebe-200 p-4 text-sm text-greenDark-800">
            <p className="font-semibold">
              Chaves de API emitidas por esta pessoa continuam funcionando:
            </p>
            <ul className="mt-2 list-disc pl-5">
              {keys.map((key) => (
                <li key={key.keyId}>
                  {key.clientName} ({key.environment}):{" "}
                  <span className="font-mono">{key.prefix}</span>
                </li>
              ))}
            </ul>
            <p className="mt-2">
              Se ela pode ter guardado alguma, emita outra em Integrações e
              revogue a antiga.
            </p>
          </div>
        )
      )}

      <div className="mt-4 flex justify-end gap-2">
        <Button variant="outline" buttonType="button" onClick={onClose}>
          Cancelar
        </Button>
        <Button
          variant="destructive"
          buttonType="button"
          disabled={isLoading}
          loading={isRemoving}
          onClick={onConfirm}
        >
          Remover
        </Button>
      </div>
    </TransitionModal>
  );
}
