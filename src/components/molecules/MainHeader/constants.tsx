import DashboardIcon from "@atoms/Icons/DashboardIcon";
import MapIcon from "@atoms/Icons/MapIcon";
import TrashIcon from "@atoms/Icons/TrashIcon";
import TruckIcon from "@atoms/Icons/TruckIcon";
import BellIcon from "@atoms/Icons/BellIcon";
import type { ComponentType } from "react";
import { renderToString } from "react-dom/server";
import {
  Building2,
  Factory,
  KeyRound,
  Plug,
  RecycleIcon,
  Users
} from "lucide-react";
import ColaboratorIcon from "@/components/atoms/Icons/ColaboratorIcon";
import type { PermissionRule } from "@/common/accessControl/permissions";

export type NavigationLink = {
  label: string;
  url: string;
  icon: (color?: string) => string;
  alertNumber: number;
  permissions: PermissionRule[];
  /**
   * Subitens. Com eles, o item só abre e fecha o grupo: a `url` não é uma tela,
   * apenas identifica o item.
   */
  children?: NavigationLink[];
};

export type NavigationSection = {
  title: string;
  links: NavigationLink[];
};

const svgIcon =
  (Icon: ComponentType<{ color?: string }>) => (color?: string) => {
    const svgString = renderToString(<Icon color={color} />);
    return `data:image/svg+xml;base64,${Buffer.from(svgString).toString(
      "base64"
    )}`;
  };

const link = (
  label: string,
  url: string,
  Icon: ComponentType<{ color?: string }>,
  permissions: PermissionRule[]
): NavigationLink => ({
  label,
  url,
  icon: svgIcon(Icon),
  alertNumber: -1,
  permissions
});

/** Itens do menu lateral, na ordem em que aparecem. */
export const navigationSections: NavigationSection[] = [
  {
    title: "Indicadores",
    links: [
      link("Dashboard", "/dashboard", DashboardIcon, ["METRICS_DASHBOARD_READ"])
    ]
  },
  {
    title: "Logística",
    links: [
      link("Rotas em tempo real", "/rotas-andamento", TruckIcon, [
        "COLLECT_READ"
      ]),
      link("Rotas", "/rotas", MapIcon, ["ROUTE_READ"]),
      link("Retiradas de lixo", "/solicitacoes-retirada", TrashIcon, [
        "WITHDRAWAL_REQUEST_READ"
      ]),
      link("Avisos", "/avisos", BellIcon, ["WARNING_READ"]),
      link("Ecopontos", "/ecopontos", RecycleIcon, ["ECOPOINT_READ"]),
      link("Destinos de resíduos", "/destinos", Factory, ["DISPOSAL_SITE_READ"])
    ]
  },
  {
    title: "Frota e equipe",
    links: [
      link(
        "Colaboradores e veículos",
        "/veiculos-colaboradores",
        ColaboratorIcon,
        [["VEHICLE_READ", "EMPLOYEE_READ"]]
      ),
      link("Equipe", "/equipe", Users, ["CITY_MEMBER_READ"])
    ]
  },
  {
    title: "Administração",
    links: [
      link("Municípios", "/municipios", Building2, ["CITY_CREATE"]),
      link("Permissões", "/permissoes", KeyRound, [
        "RBAC_PERMISSION_READ",
        "RBAC_USER_PERMISSION_READ",
        "RBAC_USER_PERMISSION_UPDATE"
      ]),
      link("Integrações", "/integracoes", Plug, [
        ["INTEGRATION_CLIENT_READ", "CITY_INTEGRATION_READ"]
      ])
    ]
  }
];

/** As telas do menu: itens sem subitens e os subitens dos demais. */
export const flattenLinks = (links: NavigationLink[]): NavigationLink[] =>
  links.flatMap((item) =>
    item.children ? flattenLinks(item.children) : [item]
  );

export const colors = [
  { name: "red", hex: "#AD0000" },
  { name: "green", hex: "#008000" },
  { name: "blue", hex: "#0000FF" },
  { name: "orange", hex: "#FF6B00" }
];
