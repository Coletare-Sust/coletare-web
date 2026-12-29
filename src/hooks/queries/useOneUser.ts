import { useQuery } from "@tanstack/react-query";

import {
  ONE_DAY_IN_MS,
  FORTY_FIVE_MINUTES_IN_MS
} from "@common/constants/generic";

import { hasPermission } from "@/common/accessControl/permissions";
import useAuth from "@/hooks/useAuth";
import useProfile from "@/hooks/queries/useProfile";
import type { UserEntity } from "@common/entities/user";
import { getUser } from "@/store/services/user";
import type { DocumentData } from "@/common/entities/documentData";

export function getOneUserQueryKey(id: string) {
  return ["user", id];
}

export const getOneUserQueryFn = (id: string) => {
  return () => getUser(id);
};

/** Só busca se quem está logado pode ver usuários; senão, `data` fica vazio. */
const useOneUser = <T = UserEntity>(
  id: string,
  select?: (data: DocumentData) => T
) => {
  const { userUid } = useAuth();
  const { data: currentUser } = useProfile(userUid);

  return useQuery(getOneUserQueryKey(id), getOneUserQueryFn(id), {
    select,
    staleTime: FORTY_FIVE_MINUTES_IN_MS,
    cacheTime: ONE_DAY_IN_MS,
    enabled: hasPermission(currentUser, "USER_READ")
  });
};

export default useOneUser;
