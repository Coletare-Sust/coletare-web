import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  getCityMembers,
  getGrantableAccess,
  getMemberApiKeys,
  inviteCityMember,
  removeCityMember,
  resendMemberInvite,
  updateCityMember,
  InviteMemberInput,
  UpdateMemberInput
} from "@/store/services/cityMembers";

const membersKey = (cityId: string) => ["city-members", cityId];

// Dados de gestão de acesso: sempre revalida.
export function useCityMembers(cityId: string) {
  return useQuery(membersKey(cityId), () => getCityMembers(cityId), {
    enabled: Boolean(cityId),
    staleTime: 0
  });
}

export function useGrantableAccess(cityId: string, enabled: boolean) {
  return useQuery(
    ["city-members-grantable", cityId],
    () => getGrantableAccess(cityId),
    { enabled: Boolean(cityId) && enabled, staleTime: 0 }
  );
}

export function useMemberApiKeys(cityId: string, memberId?: string) {
  return useQuery(
    ["city-member-api-keys", cityId, memberId],
    () => getMemberApiKeys(cityId, memberId as string),
    { enabled: Boolean(cityId && memberId), staleTime: 0, cacheTime: 0 }
  );
}

function useMembersMutation<TInput, TOutput>(
  cityId: string,
  mutate: (input: TInput) => Promise<TOutput>
) {
  const queryClient = useQueryClient();
  return useMutation(mutate, {
    onSuccess: () => queryClient.invalidateQueries(membersKey(cityId))
  });
}

export const useInviteMember = (cityId: string) =>
  useMembersMutation(cityId, (input: InviteMemberInput) =>
    inviteCityMember(cityId, input)
  );

export const useResendInvite = (cityId: string) =>
  useMembersMutation(cityId, (memberId: string) =>
    resendMemberInvite(cityId, memberId)
  );

export const useUpdateMember = (cityId: string) =>
  useMembersMutation(
    cityId,
    ({ memberId, input }: { memberId: string; input: UpdateMemberInput }) =>
      updateCityMember(cityId, memberId, input)
  );

export const useRemoveMember = (cityId: string) =>
  useMembersMutation(cityId, (memberId: string) =>
    removeCityMember(cityId, memberId)
  );
