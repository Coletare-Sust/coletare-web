"use client";
import React, { useState } from "react";
import { useMutation } from "@tanstack/react-query";
import Image from "next/image";
import { useRouter } from "next/navigation";

import Button from "@atoms/Button/button";
import Title from "@atoms/Title/title";
import MoreDropdown from "@atoms/MoreDropdown/moreDropdown";
import LoadingComponent from "@atoms/Loading/loading";
import Input from "@atoms/Input/input";
import ConfirmationModal from "@molecules/ConfirmationModal/confirmationModal";
import { wrapper } from "@/common/constants/wrapper";
import usePaginatedCities from "@/hooks/queries/usePaginatedCities";
import PaginationControls from "@/components/molecules/PaginationControls/paginationControls";
import { errorToast, successToast } from "@/hooks/useAppToast";
import useAuth from "@/hooks/useAuth";
import useProfile from "@/hooks/queries/useProfile";
import { UserEntity } from "@/common/entities/user";
import { deleteUser } from "@/store/services/user";
import { queryClient } from "@/store/providers/queryClient";
import { hasPermission } from "@/common/accessControl/permissions";

const Municipios = () => {
  const router = useRouter();
  const { userUid } = useAuth();
  const { data: user } = useProfile(userUid);
  const [page, setPage] = useState(0);
  const [name, setName] = useState("");
  const {
    data: citiesPage,
    isLoading: isLoadingCities,
    isFetching
  } = usePaginatedCities(page, 10, { name });
  const cities = citiesPage?.content ?? [];
  const [openDeleteModal, setOpenDeleteModal] = useState(false);
  const [loading, setLoading] = useState(false);
  const [clickedCity, setClickedCity] = useState<UserEntity>();

  React.useEffect(() => {
    setPage(0);
  }, [name]);

  const mutationDelete = useMutation(
    async (data: UserEntity) => {
      // Um único DELETE /user/{id}; a imagem fica no storage do backend.
      await deleteUser(data.id);
    },
    {
      onSuccess: () => {
        successToast("Município excluído com sucesso!");
        queryClient.invalidateQueries(["cities"]);
      },
      onError: () => {
        errorToast("Não foi possível excluir o município");
      },
      onSettled: () => {
        setLoading(false);
      }
    }
  );

  const handleDelete = async (data: UserEntity | undefined) => {
    setOpenDeleteModal(false);
    if (!data) return;
    setLoading(true);
    mutationDelete.mutate(data);
  };

  const canCreateCity = hasPermission(user, "CITY_CREATE");
  const canUpdateCity = hasPermission(user, "CITY_UPDATE");
  const canDeleteCity = hasPermission(user, "USER_DELETE");

  return (
    <section style={wrapper} className="space-y-[64px] pb-16">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <Title>Municípios</Title>
        {canCreateCity && (
          <Button onClick={() => router.push("/municipios/cadastrar")}>
            <div className="flex items-center gap-2">
              <Image
                src="/icon-plus-white.svg"
                width={22}
                height={22}
                alt="Icone de Adicionar"
                className="dark:invert"
              />
              <span>Cadastrar Novo</span>
            </div>
          </Button>
        )}
      </div>
      <Input
        name="cityName"
        placeholder="Buscar por nome do municipio"
        value={name}
        onChange={(event) => setName(event.target.value)}
        className="max-w-md"
      />
      {loading || isLoadingCities ? (
        <div className="flex h-[200px] items-center">
          <LoadingComponent />
        </div>
      ) : (
        cities.map((city) => (
          <div
            className="flex flex-col gap-6 rounded-[8px] border border-greenBlue-600 px-4 py-6 dark:border-border xl:flex-row xl:items-center"
            key={city.id}
          >
            <div className="flex min-w-0 flex-col items-start gap-3 sm:flex-row sm:items-center sm:gap-6 xl:w-2/5">
              <Image
                src={city.image ?? "/random-img.svg"}
                width={300}
                height={90}
                alt="Imagem do município"
                className="h-[70px] w-[200px] shrink-0 object-contain object-left sm:h-[90px] xl:w-[160px]"
                unoptimized
              />
              <p className="min-w-0 text-[20px] font-medium text-heading [overflow-wrap:anywhere]">
                {city.name}
              </p>
            </div>
            <div className="flex min-w-0 items-start justify-between gap-3 xl:flex-1 xl:items-center">
              <div className="grid min-w-0 flex-1 grid-cols-1 gap-4 sm:grid-cols-3">
                <div className="flex min-w-0 flex-col gap-1">
                  <span className="font-medium">Login</span>
                  <span className="text-[14px] [overflow-wrap:anywhere]">
                    {city.email}
                  </span>
                </div>
                <div className="flex min-w-0 flex-col gap-1">
                  <span className="font-medium">Facilitador</span>
                  <span className="text-[14px] [overflow-wrap:anywhere]">
                    {city.facilitatorName}
                  </span>
                </div>
                <div className="flex min-w-0 flex-col gap-1">
                  <span className="font-medium">Email de contato</span>
                  <span className="text-[14px] [overflow-wrap:anywhere]">
                    {city.supportEmail}
                  </span>
                </div>
              </div>
              {(canUpdateCity || canDeleteCity) && (
                <MoreDropdown
                  options={[
                    ...(canUpdateCity
                      ? [
                          {
                            label: "Editar",
                            onClick: () => {
                              router.push(
                                `/municipios/cadastrar?id=${city.id}`
                              );
                            }
                          }
                        ]
                      : []),
                    ...(canDeleteCity
                      ? [
                          {
                            label: "Excluir",
                            onClick: () => {
                              setOpenDeleteModal(true);
                              setClickedCity(city);
                            }
                          }
                        ]
                      : [])
                  ]}
                />
              )}
            </div>
          </div>
        ))
      )}
      {!isLoadingCities && cities.length === 0 && (
        <p className="text-center text-sm">
          Não há cidades cadastradas ainda ...
        </p>
      )}
      <PaginationControls
        page={page}
        totalPages={citiesPage?.totalPages}
        isLoading={isFetching}
        onPageChange={setPage}
      />
      <ConfirmationModal
        destructive
        title="Excluir município"
        description="Tem certeza de deseja excluir esse município? Todos os dados relativos a ele serão excluídos e não poderão ser recuperados."
        isOpen={openDeleteModal}
        onOpenChange={setOpenDeleteModal}
        onConfirm={() => handleDelete(clickedCity)}
      />
    </section>
  );
};

export default Municipios;
