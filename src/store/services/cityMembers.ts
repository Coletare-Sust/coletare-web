import { apiFetch } from "@/utils/apiFetch";
import type { PermissionDTO } from "@/store/services/access";

// ---------- Backend DTOs (/city/{cityId}/members) ----------

export interface CityMember {
  id: string;
  name: string;
  email: string;
  profile: string;
  extraPermissions: string[];
  revokedPermissions: string[];
  /** O que vale agora, já limitado pelo que a cidade tem liberado. */
  permissions: string[];
  active: boolean;
  invitePending: boolean;
  createdAt: string;
}

export interface MemberProfile {
  key: string;
  name: string;
  description: string;
  permissions: string[];
}

/** O que quem está logado pode conceder. */
export interface GrantableAccess {
  profiles: MemberProfile[];
  permissions: PermissionDTO[];
}

export interface InvitedMember {
  member: CityMember;
  inviteSent: boolean;
}

export interface MemberApiKey {
  keyId: string;
  prefix: string;
  environment: string;
  clientId: string;
  clientName: string;
  expiresAt: string;
}

export interface MemberAccessInput {
  profile: string;
  extraPermissions: string[];
  revokedPermissions: string[];
}

export type InviteMemberInput = MemberAccessInput & {
  name: string;
  email: string;
};

export type UpdateMemberInput = Partial<MemberAccessInput> & {
  name?: string;
  active?: boolean;
};

// ---------- Services ----------

const membersPath = (cityId: string) => `/city/${cityId}/members`;

export const getCityMembers = (cityId: string) =>
  apiFetch<CityMember[]>(membersPath(cityId));

export const getGrantableAccess = (cityId: string) =>
  apiFetch<GrantableAccess>(`${membersPath(cityId)}/profiles`);

export const inviteCityMember = (cityId: string, input: InviteMemberInput) =>
  apiFetch<InvitedMember>(membersPath(cityId), {
    method: "POST",
    body: JSON.stringify(input)
  });

export const resendMemberInvite = (cityId: string, memberId: string) =>
  apiFetch<InvitedMember>(`${membersPath(cityId)}/${memberId}/invite`, {
    method: "POST"
  });

export const updateCityMember = (
  cityId: string,
  memberId: string,
  input: UpdateMemberInput
) =>
  apiFetch<CityMember>(`${membersPath(cityId)}/${memberId}`, {
    method: "PUT",
    body: JSON.stringify(input)
  });

export const removeCityMember = async (cityId: string, memberId: string) => {
  await apiFetch(`${membersPath(cityId)}/${memberId}`, { method: "DELETE" });
};

export const getMemberApiKeys = (cityId: string, memberId: string) =>
  apiFetch<MemberApiKey[]>(`${membersPath(cityId)}/${memberId}/api-keys`);
