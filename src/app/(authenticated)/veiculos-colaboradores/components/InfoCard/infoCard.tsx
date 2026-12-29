import { useState } from "react";
import { useRouter } from "next/navigation";
import { useMutation, useQueryClient } from "@tanstack/react-query";

import MoreDropdown from "@atoms/MoreDropdown/moreDropdown";
import ConfirmationModal from "@molecules/ConfirmationModal/confirmationModal";
import { errorToast, successToast } from "@/hooks/useAppToast";
import useAuth from "@/hooks/useAuth";
import useProfile from "@/hooks/queries/useProfile";
import { hasPermission } from "@/common/accessControl/permissions";

import { InfoCardProps } from "./types";

const InfoCard = ({ title, values, id, type }: InfoCardProps) => {
  const queryClient = useQueryClient();
  const router = useRouter();
  const { deleteUserAuth, userUid } = useAuth();
  const { data: user } = useProfile(userUid);

  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);

  const mutationDelete = useMutation(
    async () => {
      await deleteUserAuth(id);
    },
    {
      onSuccess: () => {
        if (type === "collaborator") {
          queryClient.invalidateQueries(["collaborators"]);
        } else if (type === "vehicle") {
          queryClient.invalidateQueries(["vehicles"]);
        }
        setIsDeleteModalOpen(false);
        successToast("Usuário deletado com sucesso");
      },
      onError: (err: Error) => {
        errorToast(err?.message || "Não foi possível excluir o usuário.");
      }
    }
  );

  const handleDelete = async () => {
    // O erro já é exibido em onError.
    await mutationDelete.mutateAsync().catch(() => undefined);
  };

  const isVehicle = type === "vehicle";
  const editPath = isVehicle ? "/cadastrar-veiculo" : "/cadastrar-colaborador";
  const options = [];
  if (hasPermission(user, isVehicle ? "VEHICLE_UPDATE" : "EMPLOYEE_UPDATE")) {
    options.push({
      label: "Editar",
      onClick: () => router.push(`${editPath}?isEdit=true&id=${id}`)
    });
  }
  if (hasPermission(user, isVehicle ? "VEHICLE_DELETE" : "EMPLOYEE_DELETE")) {
    options.push({
      label: "Excluir",
      onClick: () => setIsDeleteModalOpen(true)
    });
  }

  return (
    <div className="relative flex w-full flex-col gap-4 rounded-lg border border-greenBlue-600 p-4 pr-14 dark:border-border lg:flex-row lg:items-center lg:gap-10 lg:pr-4">
      <p className="text-lg font-medium text-heading lg:mr-10 lg:w-44 lg:text-xl">
        {title}
      </p>
      <div className="grid min-w-0 grid-cols-1 gap-4 min-[420px]:grid-cols-2 lg:flex lg:w-2/3 lg:gap-10">
        {values.map((value, index) => {
          return (
            <div
              className="flex min-w-0 flex-1 flex-col gap-1 lg:gap-6"
              key={index}
            >
              <p className="font-medium text-foreground">{value.label}</p>
              <p className="min-w-0 text-sm text-foreground [overflow-wrap:anywhere]">
                {value.content}
              </p>
            </div>
          );
        })}
      </div>
      {options.length > 0 && (
        <div className="absolute right-4 top-4 cursor-pointer lg:top-1/2 lg:-translate-y-1/2">
          <MoreDropdown options={options} />
        </div>
      )}
      <ConfirmationModal
        isOpen={isDeleteModalOpen}
        onOpenChange={setIsDeleteModalOpen}
        destructive
        title={`Tem certeza que deseja excluir esse ${
          type === "collaborator" ? "colaborador" : "veiculo"
        }?`}
        description="Essa ação não poderá ser desfeita."
        onConfirm={handleDelete}
      />
    </div>
  );
};

export default InfoCard;
