"use client";

import React, { useState } from "react";

import Title from "@atoms/Title/title";
import Button from "@atoms/Button/button";
import LoadingComponent from "@atoms/Loading/loading";
import Dropdown from "@atoms/Dropdown/dropdown";
import { AccordionChildren } from "@atoms/Accordion/accordion";
import InputField from "@molecules/InputField/inputField";
import ConfirmationModal from "@molecules/ConfirmationModal/confirmationModal";
import TransitionModal from "@molecules/TransitionModal/transitionModal";
import { wrapper } from "@/common/constants/wrapper";
import { errorToast, successToast } from "@/hooks/useAppToast";
import { hasPermission } from "@/common/accessControl/permissions";
import useAuth from "@/hooks/useAuth";
import useProfile from "@/hooks/queries/useProfile";
import useAllCities from "@/hooks/queries/useAllCities";
import {
  useApiKeys,
  useCreateCityIntegration,
  useCreateIntegrationClient,
  useIntegrationClients,
  useIssueApiKey,
  useRevokeApiKey,
  useRotateApiKey,
  useUpdateIntegrationClient
} from "@/hooks/queries/integrations/useIntegrations";
import type {
  IntegrationClient,
  IntegrationEnvironment,
  IssuedApiKey
} from "@/store/services/integrations";
import { Badge } from "@/components/ui/badge";
import { Checkbox } from "@/components/ui/checkbox";

const splitList = (value: string) =>
  value
    .split(/[\s,;]+/)
    .map((item) => item.trim())
    .filter(Boolean);

const formatDate = (iso?: string | null) =>
  iso ? new Date(iso).toLocaleString("pt-BR") : "—";

const KEY_STATUS: Record<
  string,
  { label: string; variant: "success" | "destructive" | "neutral" }
> = {
  ACTIVE: { label: "Ativa", variant: "success" },
  EXPIRED: { label: "Expirada", variant: "neutral" },
  REVOKED: { label: "Revogada", variant: "destructive" }
};

const ENVIRONMENT_LABELS: Record<IntegrationEnvironment, string> = {
  LIVE: "LIVE (dados reais)",
  TEST: "TEST (sandbox, dados fictícios)"
};

/** Pede confirmação antes de uma ação destrutiva (usa o ConfirmationModal da página). */
type AskConfirm = (
  title: string,
  description: string,
  onConfirm: () => Promise<void>,
  destructive?: boolean
) => void;

// ---------- Modal "copie agora, não será exibida novamente" ----------

const RevealKeyDialog = ({
  issued,
  onClose
}: {
  issued: IssuedApiKey | null;
  onClose: () => void;
}) => {
  const [copied, setCopied] = useState(false);

  async function copy() {
    if (!issued) return;
    try {
      await navigator.clipboard.writeText(issued.apiKey);
      setCopied(true);
    } catch {
      errorToast("Não foi possível copiar. Selecione e copie manualmente.");
    }
  }

  function close() {
    setCopied(false);
    onClose();
  }

  return (
    <TransitionModal
      isOpen={Boolean(issued)}
      setIsOpen={() => undefined}
      // Fechar sem querer perderia a key para sempre: só o botão fecha.
      dismissible={false}
      title="Chave de API emitida"
      description="Copie agora: esta chave não será exibida novamente. Se perdê-la, será preciso emitir outra."
    >
      <code
        data-testid="issued-api-key"
        className="mt-4 block break-all rounded-lg border border-greenBlue-800 bg-greenBebe-200 p-3 text-sm"
      >
        {issued?.apiKey}
      </code>

      <div className="mt-4 flex gap-3">
        <Button
          variant={copied ? "primary" : "outline"}
          className="w-fit"
          onClick={copy}
        >
          {copied ? "Copiada!" : "Copiar chave"}
        </Button>
        <Button className="w-fit" onClick={close}>
          Já guardei a chave
        </Button>
      </div>
    </TransitionModal>
  );
};

// ---------- Keys de um parceiro ----------

const ClientKeys = ({
  client,
  cityId,
  canManage,
  onIssued,
  askConfirm
}: {
  client: IntegrationClient;
  cityId?: string;
  canManage: boolean;
  onIssued: (issued: IssuedApiKey) => void;
  askConfirm: AskConfirm;
}) => {
  const { data: keys, isLoading } = useApiKeys(client.id, cityId);
  const { mutateAsync: issue, isLoading: issuing } = useIssueApiKey(
    client.id,
    cityId
  );
  const { mutateAsync: rotate } = useRotateApiKey(client.id, cityId);
  const { mutateAsync: revoke } = useRevokeApiKey(client.id, cityId);

  async function handleIssue() {
    try {
      onIssued(await issue());
    } catch (err: any) {
      errorToast(err?.message || "Não foi possível emitir a chave.");
    }
  }

  const handleRotate = (keyId: string) =>
    askConfirm(
      "Rotacionar chave",
      "Rotacionar emite uma chave nova; a atual continua valendo só durante o período de transição.",
      async () => {
        try {
          onIssued(await rotate(keyId));
        } catch (err: any) {
          errorToast(err?.message || "Não foi possível rotacionar a chave.");
        }
      }
    );

  const handleRevoke = (keyId: string) =>
    askConfirm(
      "Revogar chave",
      "A revogação é imediata: quem usa esta chave perde o acesso.",
      async () => {
        try {
          await revoke(keyId);
          successToast("Chave revogada.");
        } catch (err: any) {
          errorToast(err?.message || "Não foi possível revogar a chave.");
        }
      },
      true
    );

  return (
    <div className="mt-6 space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="font-semibold text-greenDark-800">Chaves de API</p>
        {canManage && (
          <Button
            className="h-fit w-fit"
            loading={issuing}
            disabled={client.status !== "ACTIVE"}
            onClick={handleIssue}
          >
            Emitir chave
          </Button>
        )}
      </div>

      {isLoading ? (
        <LoadingComponent />
      ) : !keys?.length ? (
        <p className="text-greenDark-800">Nenhuma chave emitida.</p>
      ) : (
        <ul className="space-y-2">
          {keys.map((key) => (
            <li
              key={key.keyId}
              className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-greenBlue-400 bg-white-1000 p-3 text-sm text-greenDark-800"
            >
              <div className="min-w-0 space-y-1">
                <p className="flex flex-wrap items-center gap-2 font-mono [overflow-wrap:anywhere]">
                  {key.prefix}…{key.last4}
                  <Badge variant={KEY_STATUS[key.status]?.variant ?? "neutral"}>
                    {KEY_STATUS[key.status]?.label ?? key.status}
                  </Badge>
                </p>
                <p>
                  Expira em {formatDate(key.expiresAt)} · último uso{" "}
                  {formatDate(key.lastUsedAt)}
                </p>
              </div>
              {canManage && key.status === "ACTIVE" && (
                <div className="flex gap-2">
                  <Button
                    variant="outline"
                    className="h-fit w-fit"
                    onClick={() => handleRotate(key.keyId)}
                  >
                    Rotacionar
                  </Button>
                  <Button
                    variant="destructive"
                    className="h-fit w-fit"
                    onClick={() => handleRevoke(key.keyId)}
                  >
                    Revogar
                  </Button>
                </div>
              )}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};

// ---------- Formulário de novo parceiro ----------

type NewIntegration = {
  name: string;
  ownerEmails: string[];
  environment: IntegrationEnvironment;
  ipAllowlist: string[];
};

type IntegrationFormProps = {
  nameLabel: string;
  namePlaceholder: string;
  initialEnvironment: IntegrationEnvironment;
  isLoading: boolean;
  /** Campos além dos comuns. */
  children?: React.ReactNode;
  onSubmit: (integration: NewIntegration) => void;
  onCancel: () => void;
};

const IntegrationForm = ({
  nameLabel,
  namePlaceholder,
  initialEnvironment,
  isLoading,
  children,
  onSubmit,
  onCancel
}: IntegrationFormProps) => {
  const [name, setName] = useState("");
  const [emails, setEmails] = useState("");
  const [ips, setIps] = useState("");
  const [environment, setEnvironment] =
    useState<IntegrationEnvironment>(initialEnvironment);

  function handleSubmit(event: React.FormEvent) {
    event.preventDefault();
    onSubmit({
      name: name.trim(),
      ownerEmails: splitList(emails),
      environment,
      ipAllowlist: splitList(ips)
    });
  }

  return (
    <form
      onSubmit={handleSubmit}
      className="mb-10 flex max-w-2xl flex-col gap-4 rounded-lg border border-greenBlue-400 bg-white-1000 p-6"
    >
      <InputField
        label={nameLabel}
        placeholder={namePlaceholder}
        name="name"
        value={name}
        onChange={(e) => setName(e.target.value)}
      />
      <InputField
        label="E-mails dos responsáveis (recebem os avisos de expiração)"
        placeholder="a@parceiro.com, b@parceiro.com"
        name="ownerEmails"
        value={emails}
        onChange={(e) => setEmails(e.target.value)}
      />
      <InputField
        label="IPs ou CIDRs permitidos (opcional, IPv4)"
        placeholder="203.0.113.10, 198.51.100.0/24"
        name="ipAllowlist"
        value={ips}
        onChange={(e) => setIps(e.target.value)}
      />

      <div className="flex flex-col gap-2">
        <label className="font-medium text-greenDark-800">
          Ambiente (não muda depois)
        </label>
        <Dropdown
          className="w-full sm:w-full"
          value={ENVIRONMENT_LABELS[environment]}
          options={(
            Object.entries(ENVIRONMENT_LABELS) as [
              IntegrationEnvironment,
              string
            ][]
          ).map(([value, label]) => ({
            label,
            onClick: () => setEnvironment(value)
          }))}
        />
      </div>

      {children}

      <div className="flex gap-3">
        <Button buttonType="submit" className="w-fit" loading={isLoading}>
          Cadastrar integração
        </Button>
        <Button
          variant="outline"
          buttonType="button"
          className="w-fit"
          onClick={onCancel}
        >
          Cancelar
        </Button>
      </div>
    </form>
  );
};

/** Cadastra e avisa; o formulário só fecha se deu certo. */
async function saveIntegration(
  save: () => Promise<unknown>,
  onDone: () => void
) {
  try {
    await save();
    successToast("Integração cadastrada. Agora emita a chave.");
    onDone();
  } catch (err: any) {
    errorToast(err?.message || "Não foi possível cadastrar a integração.");
  }
}

const NewClientForm = ({ onDone }: { onDone: () => void }) => {
  const { data: cities } = useAllCities();
  const { mutateAsync: create, isLoading } = useCreateIntegrationClient();
  const [cityIds, setCityIds] = useState<string[]>([]);

  function toggleCity(id: string, checked: boolean) {
    setCityIds((prev) =>
      checked ? [...prev, id] : prev.filter((item) => item !== id)
    );
  }

  function handleSubmit(integration: NewIntegration) {
    if (
      !integration.name ||
      integration.ownerEmails.length === 0 ||
      cityIds.length === 0
    ) {
      errorToast("Informe nome, e-mail do responsável e ao menos uma cidade.");
      return;
    }
    saveIntegration(
      () =>
        create({
          ...integration,
          allowedCityIds: cityIds,
          scopes: ["BIOMASS_READ"]
        }),
      onDone
    );
  }

  return (
    <IntegrationForm
      nameLabel="Nome do parceiro"
      namePlaceholder="Digite o nome do parceiro"
      initialEnvironment="LIVE"
      isLoading={isLoading}
      onSubmit={handleSubmit}
      onCancel={onDone}
    >
      <fieldset>
        <legend className="mb-2 font-medium text-greenDark-800">
          Cidades liberadas
        </legend>
        <div className="grid max-h-48 grid-cols-1 gap-2 overflow-y-auto sm:grid-cols-2">
          {(cities ?? []).map((city) => (
            <div key={city.id} className="flex items-center gap-2">
              <Checkbox
                id={`city-${city.id}`}
                checked={cityIds.includes(city.id)}
                onCheckedChange={(checked) =>
                  toggleCity(city.id, checked === true)
                }
              />
              <label
                htmlFor={`city-${city.id}`}
                className="cursor-pointer text-greenDark-800"
              >
                {city.name}
              </label>
            </div>
          ))}
        </div>
      </fieldset>
    </IntegrationForm>
  );
};

const NewCityIntegrationForm = ({
  cityId,
  onDone
}: {
  cityId: string;
  onDone: () => void;
}) => {
  const { mutateAsync: create, isLoading } = useCreateCityIntegration(cityId);

  function handleSubmit(integration: NewIntegration) {
    if (!integration.name || integration.ownerEmails.length === 0) {
      errorToast("Informe nome e e-mail do responsável.");
      return;
    }
    saveIntegration(() => create(integration), onDone);
  }

  return (
    <IntegrationForm
      nameLabel="Nome da integração"
      namePlaceholder="Digite o nome da integração"
      initialEnvironment="TEST"
      isLoading={isLoading}
      onSubmit={handleSubmit}
      onCancel={onDone}
    />
  );
};

/** Só a Pegasus vê: a prefeitura só tem integrações dela mesma. */
const ClientCities = ({ client }: { client: IntegrationClient }) => {
  const { data: cities } = useAllCities();
  const cityName = (id: string) =>
    cities?.find((city) => city.id === id)?.name ?? id;

  return (
    <>
      <p>
        <strong>Cidades:</strong>{" "}
        {client.allowedCityIds.map(cityName).join(", ")}
      </p>
      {client.ownerCityId && (
        <p>
          <strong>Cadastrada por:</strong> {cityName(client.ownerCityId)}
        </p>
      )}
    </>
  );
};

// ---------- Página ----------

const IntegracoesPage = () => {
  const { userUid } = useAuth();
  const { data: user } = useProfile(userUid);
  // A Pegasus cuida das integrações de todos; a prefeitura, das próprias.
  const isPlatform = user?.role === "platformAdmin";
  const cityId = isPlatform ? undefined : (user?.cityId as string);
  const canManage = hasPermission(
    user,
    isPlatform ? "INTEGRATION_CLIENT_MANAGE" : "CITY_INTEGRATION_MANAGE"
  );

  const { data: clients, isLoading } = useIntegrationClients(cityId);
  const { mutateAsync: updateClient } = useUpdateIntegrationClient(cityId);

  const [showForm, setShowForm] = useState(false);
  const [openItem, setOpenItem] = useState("");
  // A key completa fica só neste estado local (nunca no cache persistido).
  const [issued, setIssued] = useState<IssuedApiKey | null>(null);
  const [pending, setPending] = useState<{
    title: string;
    description: string;
    onConfirm: () => Promise<void>;
    destructive?: boolean;
  } | null>(null);
  const [confirming, setConfirming] = useState(false);

  const askConfirm: AskConfirm = (title, description, onConfirm, destructive) =>
    setPending({ title, description, onConfirm, destructive });

  async function runPending() {
    if (!pending) return;
    setConfirming(true);
    try {
      await pending.onConfirm();
    } finally {
      setConfirming(false);
      setPending(null);
    }
  }

  async function changeStatus(client: IntegrationClient, suspending: boolean) {
    try {
      await updateClient({
        clientId: client.id,
        input: { status: suspending ? "SUSPENDED" : "ACTIVE" }
      });
      successToast(
        suspending ? "Integração suspensa." : "Integração reativada."
      );
    } catch (err: any) {
      errorToast(err?.message || "Não foi possível alterar o status.");
    }
  }

  function suspendWarning(client: IntegrationClient) {
    if (!isPlatform) {
      return "Suspender bloqueia todas as chaves desta integração.";
    }
    return client.ownerCityId
      ? "Suspender bloqueia todas as chaves, e a prefeitura não consegue reativar."
      : "Suspender bloqueia todas as chaves deste parceiro.";
  }

  const suspend = (client: IntegrationClient) =>
    askConfirm(
      "Suspender integração",
      suspendWarning(client),
      () => changeStatus(client, true),
      true
    );

  // A Pegasus também pode suspender o que a prefeitura já suspendeu, para ela não reativar.
  const canSuspend = (client: IntegrationClient) =>
    client.status === "ACTIVE" ||
    (isPlatform && Boolean(client.ownerCityId) && !client.suspendedByPlatform);

  const canReactivate = (client: IntegrationClient) =>
    client.status === "SUSPENDED" &&
    (isPlatform || !client.suspendedByPlatform);

  const statusLabel = (client: IntegrationClient) => {
    if (client.status === "ACTIVE") return "Ativa";
    return client.ownerCityId && client.suspendedByPlatform
      ? "Suspensa pela Pegasus"
      : "Suspensa";
  };

  return (
    <div style={wrapper} className="py-14">
      <div className="mb-8 flex flex-wrap items-center justify-between gap-3 sm:mb-14">
        <Title>Integrações</Title>
        {canManage && !showForm && (
          <Button className="w-fit" onClick={() => setShowForm(true)}>
            Nova integração
          </Button>
        )}
      </div>

      {showForm &&
        (cityId ? (
          <NewCityIntegrationForm
            cityId={cityId}
            onDone={() => setShowForm(false)}
          />
        ) : (
          <NewClientForm onDone={() => setShowForm(false)} />
        ))}

      {isLoading ? (
        <LoadingComponent />
      ) : !clients?.length ? (
        <p className="text-lg font-medium text-greenDark-800">
          Nenhuma integração cadastrada.
        </p>
      ) : (
        <AccordionChildren
          openItem={openItem}
          setOpenItem={setOpenItem}
          items={clients.map((client) => ({
            title: client.name,
            properties: [
              {
                prop: "Ambiente",
                answer: (
                  <Badge
                    variant={
                      client.environment === "LIVE" ? "default" : "warning"
                    }
                  >
                    {client.environment}
                  </Badge>
                )
              },
              {
                prop: "Situação",
                answer: (
                  <Badge
                    variant={
                      client.status === "ACTIVE" ? "success" : "destructive"
                    }
                  >
                    {statusLabel(client)}
                  </Badge>
                )
              }
            ],
            children: (
              <div>
                <div className="flex flex-wrap items-start justify-between gap-4">
                  <div className="space-y-1 text-greenDark-800">
                    <p>
                      <strong>Responsáveis:</strong>{" "}
                      {client.ownerEmails.join(", ")}
                    </p>
                    {isPlatform && <ClientCities client={client} />}
                    <p>
                      <strong>IPs permitidos:</strong>{" "}
                      {client.ipAllowlist.length
                        ? client.ipAllowlist.join(", ")
                        : "qualquer"}
                    </p>
                  </div>
                  {canManage && (
                    <div className="flex gap-2">
                      {canReactivate(client) && (
                        <Button
                          className="h-fit w-fit"
                          onClick={() => changeStatus(client, false)}
                        >
                          Reativar
                        </Button>
                      )}
                      {canSuspend(client) && (
                        <Button
                          variant="destructive"
                          className="h-fit w-fit"
                          onClick={() => suspend(client)}
                        >
                          Suspender
                        </Button>
                      )}
                    </div>
                  )}
                </div>

                <ClientKeys
                  client={client}
                  cityId={cityId}
                  canManage={canManage}
                  onIssued={setIssued}
                  askConfirm={askConfirm}
                />
              </div>
            )
          }))}
          itemClassName="mb-4"
          triggerClassName={`
            bg-white-1000 border border-greenBlue-400
            p-4 pr-12 xl:pr-4
            xl:grid xl:grid-cols-[minmax(0,1fr)_minmax(0,1fr)_minmax(0,1fr)_auto] gap-4 xl:items-center
            rounded-lg
            data-[state=open]:rounded-b-none
            data-[state=open]:border-b-0
            transition-all
          `}
          contentClassName="bg-white-800 border border-greenBlue-400 border-t-0 py-8 px-6 rounded-b-lg"
        />
      )}

      <RevealKeyDialog issued={issued} onClose={() => setIssued(null)} />

      <ConfirmationModal
        isOpen={Boolean(pending)}
        onOpenChange={(open) => !open && setPending(null)}
        onConfirm={runPending}
        confirmIsLoading={confirming}
        title={pending?.title ?? ""}
        description={pending?.description ?? ""}
        destructive={pending?.destructive}
      />
    </div>
  );
};

export default IntegracoesPage;
