"use client";

import { useState } from "react";

import Title from "@atoms/Title/title";
import Dropdown from "@atoms/Dropdown/dropdown";
import LoadingComponent from "@atoms/Loading/loading";
import { wrapper } from "@/common/constants/wrapper";
import { hasPermission } from "@/common/accessControl/permissions";
import useAuth from "@/hooks/useAuth";
import useProfile from "@/hooks/queries/useProfile";
import useAllCities from "@/hooks/queries/useAllCities";

import CityTeam from "./components/cityTeam";

type TeamProps = { currentUserId: string; canManage: boolean };

/** A Pegasus não tem cidade própria: escolhe de qual equipe vai cuidar. */
function AnyCityTeam(props: TeamProps) {
  const { data: cities = [], isLoading, isError } = useAllCities();
  const [chosenId, setChosenId] = useState<string | null>(null);
  const city = cities.find((item) => item.id === chosenId) ?? cities[0];

  if (isLoading) return <LoadingComponent />;
  if (!city) {
    return (
      <p role={isError ? "alert" : undefined} className="text-muted-foreground">
        {isError
          ? "Não foi possível carregar as cidades. Recarregue a página."
          : "Nenhuma cidade cadastrada."}
      </p>
    );
  }
  return (
    <>
      <Dropdown
        className="mb-8"
        value={city.name}
        options={cities.map((item) => ({
          label: item.name,
          onClick: () => setChosenId(item.id)
        }))}
      />
      <CityTeam key={city.id} cityId={city.id} {...props} />
    </>
  );
}

export default function EquipePage() {
  const { userUid } = useAuth();
  const { data: user } = useProfile(userUid);

  if (!user) return null;
  const team = {
    currentUserId: user.id,
    canManage: hasPermission(user, "CITY_MEMBER_MANAGE")
  };

  return (
    <div style={wrapper} className="py-14">
      <Title className="mb-3">Equipe</Title>
      <p className="mb-8 max-w-3xl text-sm text-muted-foreground">
        Cada pessoa entra com o próprio e-mail e senha e vê só o que o perfil
        dela permite.
      </p>
      {user.role === "platformAdmin" ? (
        <AnyCityTeam {...team} />
      ) : (
        <CityTeam cityId={user.cityId as string} {...team} />
      )}
    </div>
  );
}
