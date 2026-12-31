"use client";

import { useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useJsApiLoader, Libraries } from "@react-google-maps/api";

import BlockInactiveUserWrapper from "@/components/templates/BlockInactiveUser/blockInactiveUser";
import AuthenticatedOnlyFeatureWrapper from "@/components/templates/Authenticated/authenticated";
import MainHeader from "@molecules/MainHeader/mainHeader";
import Footer from "@molecules/Footer/footer";
import Sidebar, {
  MobileSidebar,
  SidebarToggle
} from "@molecules/Sidebar/sidebar";
import LoadingComponent from "@/components/atoms/Loading/loading";

import useAuth from "@/hooks/useAuth";
import useProfile from "@/hooks/queries/useProfile";
import useWithdrawalRequestCount from "@/hooks/queries/useWithdrawalRequestCount";
import {
  canAccessAll,
  hasPermission
} from "@/common/accessControl/permissions";
import { getRouteAccessRule } from "@/common/accessControl/routes";

import { linksAdmin, linksCity } from "@molecules/MainHeader/constants";
import { cn } from "@/utils";
import { getWorkingCityId } from "@/common/accessControl/cityScope";

const libraries: Libraries = ["places", "geometry", "drawing", "visualization"];

/** O mapa ocupa tudo abaixo do cabeçalho: sem margens nem rodapé, que fariam a página rolar. */
const fullScreenMaps = [
  "/criar-rota",
  "/rotas-andamento",
  "/ecopontos/criar-ecoponto",
  "/destinos/cadastrar"
];

export default function Layout({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const [isSidebarOpen, setIsSidebarOpen] = useState(false);
  const [isMobileMenuOpen, setIsMobileMenuOpen] = useState(false);

  const { isLoaded, loadError } = useJsApiLoader({
    id: "google-map-script",
    googleMapsApiKey: process.env.NEXT_PUBLIC_GOOGLE_MAPS_API_KEY as string,
    libraries
  });

  const { userUid } = useAuth();
  const { data: user } = useProfile(userUid);

  const baseLinks = [...linksCity, ...linksAdmin];

  const { data: openedSolicitationsCount = 0 } = useWithdrawalRequestCount(
    getWorkingCityId(user),
    hasPermission(user, "WITHDRAWAL_REQUEST_READ")
  );

  const linksComNotificacao = baseLinks
    .filter((link) => canAccessAll(user, link.permissions))
    .filter(
      (link, index, links) =>
        links.findIndex((item) => item.url === link.url) === index
    )
    .filter((link) => !link.hiddenInSidebar)
    .map((link) => {
      if (
        link.url === "/solicitacoes-retirada" &&
        openedSolicitationsCount > 0
      ) {
        return { ...link, alertNumber: openedSolicitationsCount };
      }
      return link;
    });

  const rotasComSidebar = [
    "/dashboard",
    "/rotas",
    "/rota",
    "/criar-rota",
    "/ecopontos",
    "/destinos",
    "/equipe",
    "/integracoes",
    "/solicitacoes-retirada",
    "/veiculos-colaboradores",
    "/avisos",
    "/rotas-andamento",
    "/municipios",
    "/permissoes"
  ];
  const deveMostrarSidebar = rotasComSidebar.some(
    (route) => pathname === route || pathname.startsWith(`${route}/`)
  );
  const isFullScreenMap = fullScreenMaps.includes(pathname);
  const routeAccessRule = getRouteAccessRule(pathname);
  const canAccessCurrentRoute =
    !routeAccessRule || canAccessAll(user, routeAccessRule.permissions);

  // O login e o logo levam ao dashboard; quem não o acessa começa na primeira tela que pode ver.
  const homeUrl =
    pathname === "/dashboard" && user && !canAccessCurrentRoute
      ? linksComNotificacao[0]?.url
      : undefined;

  useEffect(() => {
    if (homeUrl) router.replace(homeUrl);
  }, [homeUrl, router]);

  const renderContent = () => {
    if (loadError) {
      console.warn("Google Maps nao pode ser carregado:", loadError);

      return (
        <div className="flex h-full min-h-[320px] items-center justify-center text-center text-muted-foreground">
          Nao foi possivel carregar o Google Maps. Verifique a chave de API.
        </div>
      );
    }
    if (user && !canAccessCurrentRoute && !homeUrl) {
      return (
        <section className="flex min-h-[60vh] flex-col items-center justify-center gap-3 text-center">
          <h1 className="text-2xl font-semibold text-foreground">
            Acesso restrito
          </h1>
          <p className="max-w-md text-sm text-muted-foreground">
            Seu usuario nao possui permissao para acessar esta tela.
          </p>
        </section>
      );
    }

    if (!isLoaded || homeUrl) {
      return (
        <div className="flex h-full min-h-[320px] items-center justify-center">
          <LoadingComponent size={32} />
        </div>
      );
    }

    return children;
  };

  return (
    <AuthenticatedOnlyFeatureWrapper>
      <BlockInactiveUserWrapper>
        <div className="flex h-dvh overflow-hidden bg-background">
          {deveMostrarSidebar && (
            <>
              <Sidebar isOpen={isSidebarOpen} links={linksComNotificacao} />
              <SidebarToggle
                isOpen={isSidebarOpen}
                onToggle={() => setIsSidebarOpen((prev) => !prev)}
              />
              <MobileSidebar
                open={isMobileMenuOpen}
                onOpenChange={setIsMobileMenuOpen}
                links={linksComNotificacao}
              />
            </>
          )}

          <div
            className={cn(
              "relative flex min-w-0 flex-1 scroll-pt-16 flex-col overflow-y-auto overflow-x-hidden bg-background transition-[margin] duration-300 ease-in-out",
              deveMostrarSidebar && (isSidebarOpen ? "lg:ml-72" : "lg:ml-20")
            )}
          >
            <MainHeader
              onOpenMenu={
                deveMostrarSidebar ? () => setIsMobileMenuOpen(true) : undefined
              }
              showAccount={!deveMostrarSidebar}
            />

            <main
              className={cn(
                "flex-1 bg-background",
                isFullScreenMap
                  ? "relative min-h-0 overflow-hidden"
                  : "p-4 sm:p-6 lg:px-8"
              )}
            >
              {renderContent()}
            </main>

            {!isFullScreenMap && <Footer />}
          </div>
        </div>
      </BlockInactiveUserWrapper>
    </AuthenticatedOnlyFeatureWrapper>
  );
}
