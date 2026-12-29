import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import {
  createCityIntegration,
  createIntegrationClient,
  getApiKeys,
  getIntegrationClients,
  issueApiKey,
  revokeApiKey,
  rotateApiKey,
  updateIntegrationClient,
  CreateCityIntegrationInput,
  CreateIntegrationClientInput,
  UpdateIntegrationClientInput
} from "@/store/services/integrations";

const clientsKey = ["integration-clients"];
const keysKey = (clientId: string) => ["integration-keys", clientId];

// Dados sensíveis de gestão: sem cache longo, sempre revalida.
// `cityId` só existe para a cidade; a Pegasus vê as de todas.
export function useIntegrationClients(cityId?: string) {
  return useQuery(
    [...clientsKey, cityId],
    () => getIntegrationClients(cityId),
    { staleTime: 0 }
  );
}

export function useApiKeys(clientId: string, cityId?: string) {
  return useQuery(keysKey(clientId), () => getApiKeys(clientId, cityId), {
    enabled: Boolean(clientId),
    staleTime: 0
  });
}

export function useCreateIntegrationClient() {
  const queryClient = useQueryClient();
  return useMutation(
    (input: CreateIntegrationClientInput) => createIntegrationClient(input),
    { onSuccess: () => queryClient.invalidateQueries(clientsKey) }
  );
}

export function useCreateCityIntegration(cityId: string) {
  const queryClient = useQueryClient();
  return useMutation(
    (input: CreateCityIntegrationInput) => createCityIntegration(cityId, input),
    { onSuccess: () => queryClient.invalidateQueries(clientsKey) }
  );
}

export function useUpdateIntegrationClient(cityId?: string) {
  const queryClient = useQueryClient();
  return useMutation(
    ({
      clientId,
      input
    }: {
      clientId: string;
      input: UpdateIntegrationClientInput;
    }) => updateIntegrationClient(clientId, input, cityId),
    { onSuccess: () => queryClient.invalidateQueries(clientsKey) }
  );
}

/**
 * Emitir/rotacionar devolvem a key completa. O resultado NÃO deve ir para o cache do
 * React Query (que é persistido em localStorage): quem chama guarda só em estado local.
 */
export function useIssueApiKey(clientId: string, cityId?: string) {
  const queryClient = useQueryClient();
  return useMutation(() => issueApiKey(clientId, cityId), {
    onSuccess: () => queryClient.invalidateQueries(keysKey(clientId))
  });
}

export function useRotateApiKey(clientId: string, cityId?: string) {
  const queryClient = useQueryClient();
  return useMutation((keyId: string) => rotateApiKey(clientId, keyId, cityId), {
    onSuccess: () => queryClient.invalidateQueries(keysKey(clientId))
  });
}

export function useRevokeApiKey(clientId: string, cityId?: string) {
  const queryClient = useQueryClient();
  return useMutation((keyId: string) => revokeApiKey(clientId, keyId, cityId), {
    onSuccess: () => queryClient.invalidateQueries(keysKey(clientId))
  });
}
