import type { UserEntity } from "@/common/entities/user";

/**
 * Cidade em que o usuário trabalha. A conta principal é a própria cidade; um membro da equipe tem
 * `cityId`. A Pegasus não tem cidade: usa o próprio id, que não corresponde a nenhuma.
 */
export function getWorkingCityId(user: UserEntity | null | undefined) {
  return (user?.cityId ?? user?.id) as string;
}

/** Com o município inativo, o backend recusa tudo menos login, perfil e logout. */
export function isCityInactive(user: UserEntity | null | undefined) {
  return user?.status === "Inativo";
}
