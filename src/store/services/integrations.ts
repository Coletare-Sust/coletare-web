import { apiFetch } from "@/utils/apiFetch";

// ---------- Backend DTOs ----------
// Pegasus: /admin/integrations/clients. Cidade: /city/{cityId}/integrations, só as próprias.

export type IntegrationEnvironment = "LIVE" | "TEST";
export type IntegrationClientStatus = "ACTIVE" | "SUSPENDED";
export type IntegrationScope = "BIOMASS_READ";

export interface IntegrationClient {
  id: string;
  name: string;
  ownerEmails: string[];
  allowedCityIds: string[];
  scopes: IntegrationScope[];
  environment: IntegrationEnvironment;
  status: IntegrationClientStatus;
  ipAllowlist: string[];
  createdBy: string;
  /** Cidade que cadastrou a integração; nulo quando foi a Pegasus. */
  ownerCityId: string | null;
  /** Só a Pegasus reativa o que ela suspendeu. */
  suspendedByPlatform: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface CreateIntegrationClientInput {
  name: string;
  ownerEmails: string[];
  allowedCityIds: string[];
  scopes: IntegrationScope[];
  environment: IntegrationEnvironment;
  ipAllowlist: string[];
}

/** A cidade não escolhe cidades nem escopo: o backend fixa os dela. */
export type CreateCityIntegrationInput = Omit<
  CreateIntegrationClientInput,
  "allowedCityIds" | "scopes"
>;

export type UpdateIntegrationClientInput = Partial<
  Omit<CreateIntegrationClientInput, "environment">
> & { status?: IntegrationClientStatus };

export interface ApiKeyInfo {
  keyId: string;
  prefix: string;
  last4: string;
  environment: IntegrationEnvironment;
  status: string;
  createdAt: string;
  expiresAt: string;
  revokedAt: string | null;
  lastUsedAt: string | null;
  lastUsedIp: string | null;
  rotatedFromKeyId: string | null;
}

/** A `apiKey` só existe nesta resposta: o backend guarda apenas o hash. */
export interface IssuedApiKey {
  key: ApiKeyInfo;
  apiKey: string;
  notice: string;
}

// ---------- Services ----------

/** Sem `cityId`, as rotas são as da Pegasus. */
const clientsPath = (cityId?: string) =>
  cityId ? `/city/${cityId}/integrations` : "/admin/integrations/clients";

export const getIntegrationClients = (cityId?: string) =>
  apiFetch<IntegrationClient[]>(clientsPath(cityId));

export const createIntegrationClient = (input: CreateIntegrationClientInput) =>
  apiFetch<IntegrationClient>(clientsPath(), {
    method: "POST",
    body: JSON.stringify(input)
  });

export const createCityIntegration = (
  cityId: string,
  input: CreateCityIntegrationInput
) =>
  apiFetch<IntegrationClient>(clientsPath(cityId), {
    method: "POST",
    body: JSON.stringify(input)
  });

export const updateIntegrationClient = (
  clientId: string,
  input: UpdateIntegrationClientInput,
  cityId?: string
) =>
  apiFetch<IntegrationClient>(`${clientsPath(cityId)}/${clientId}`, {
    method: "PUT",
    body: JSON.stringify(input)
  });

export const getApiKeys = (clientId: string, cityId?: string) =>
  apiFetch<ApiKeyInfo[]>(`${clientsPath(cityId)}/${clientId}/keys`);

export const issueApiKey = (clientId: string, cityId?: string) =>
  apiFetch<IssuedApiKey>(`${clientsPath(cityId)}/${clientId}/keys`, {
    method: "POST",
    body: JSON.stringify({})
  });

export const rotateApiKey = (
  clientId: string,
  keyId: string,
  cityId?: string
) =>
  apiFetch<IssuedApiKey>(
    `${clientsPath(cityId)}/${clientId}/keys/${keyId}/rotate`,
    { method: "POST" }
  );

export const revokeApiKey = async (
  clientId: string,
  keyId: string,
  cityId?: string
) => {
  await apiFetch(`${clientsPath(cityId)}/${clientId}/keys/${keyId}`, {
    method: "DELETE"
  });
};
