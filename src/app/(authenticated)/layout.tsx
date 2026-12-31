"use client";

import { useEffect, useState } from "react";
import { usePathname, useRouter } from "next/navigation";
import { useJsApiLoader, Libraries } from "@react-google-maps/api";

import AuthenticatedOnlyFeatureWrapper from "@/components/templates/Authenticated/authenticated";
import MainHeader from "@molecules/MainHeader/mainHeader";
import Footer from "@molecules/Footer/footer";
import ScreenMessage from "@molecules/ScreenMessage/screenMessage";
import PausedTruckScene from "@organisms/PausedTruckScene";
import Sidebar, {
  MobileSidebar,
  SidebarToggle
} from "@molecules/Sidebar/sidebar";
import Button from "@atoms/Button/button";
import LoadingComponent from "@/components/atoms/Loading/loading";

import useAuth from "@/hooks/useAuth";
import { errorToast } from "@/hooks/useAppToast";
import { queryClient } from "@/store/providers/queryClient";
import useProfile from "@/hooks/queries/useProfile";
import useWithdrawalRequestCount from "@/hooks/queries/useWithdrawalRequestCount";
import {
  canAccessAll,
  hasPermission
} from "@/common/accessControl/permissions";
import { getRouteAccessRule } from "@/common/accessControl/routes";

import {
  flattenLinks,
  navigationSections,
  type NavigationLink
} from "@molecules/MainHeader/constants";
import { cn } from "@/utils";
import {
  getWorkingCityId,
  isCityInactive
} from "@/common/accessControl/cityScope";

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

  const { userUid, refreshProfile } = useAuth();
  const { data: user } = useProfile(userUid);
  const cityInactive = isCityInactive(user);
  const [isCheckingCity, setIsCheckingCity] = useState(false);

  // Os services devolvem listas vazias quando o pedido é recusado: guardadas, elas apareceriam
  // como se fossem os dados da cidade depois da reativação.
  useEffect(() => {
    if (!cityInactive) return;
    queryClient.removeQueries({
      predicate: (query) => query.queryKey[0] !== "profile"
    });
  }, [cityInactive]);

  const checkCityAgain = async () => {
    setIsCheckingCity(true);
    const profile = await refreshProfile();
    setIsCheckingCity(false);
    if (!profile) {
      errorToast("Não foi possível verificar agora. Tente novamente.");
    } else if (isCityInactive(profile)) {
      errorToast("O acesso ainda está pausado.", "inactive-city");
    }
  };

  const { data: openedSolicitationsCount = 0 } = useWithdrawalRequestCount(
    getWorkingCityId(user),
    !cityInactive && hasPermission(user, "WITHDRAWAL_REQUEST_READ")
  );

  // Cada pessoa vê só o que pode acessar; um grupo sem nenhum item some junto com o título.
  const visibleLinks = (links: NavigationLink[]): NavigationLink[] =>
    links
      .filter((link) => canAccessAll(user, link.permissions))
      .map((link) => ({
        ...link,
        alertNumber:
          link.url === "/solicitacoes-retirada" && openedSolicitationsCount > 0
            ? openedSolicitationsCount
            : link.alertNumber,
        children: link.children && visibleLinks(link.children)
      }))
      .filter((link) => !link.children || link.children.length > 0);

  const menuSections = navigationSections
    .map((section) => ({ ...section, links: visibleLinks(section.links) }))
    .filter((section) => section.links.length > 0);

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
  const routeAccessRule = getRouteAccessRule(pathname);
  const canAccessCurrentRoute =
    !routeAccessRule || canAccessAll(user, routeAccessRule.permissions);
  // Os avisos que entram no lugar do mapa seguem com margens e rodapé.
  const isFullScreenMap =
    fullScreenMaps.includes(pathname) && !cityInactive && canAccessCurrentRoute;

  // O login e o logo levam ao dashboard; quem não o acessa começa na primeira tela que pode ver.
  const homeUrl =
    pathname === "/dashboard" && user && !canAccessCurrentRoute
      ? flattenLinks(menuSections.flatMap((section) => section.links))[0]?.url
      : undefined;

  useEffect(() => {
    if (homeUrl) router.replace(homeUrl);
  }, [homeUrl, router]);

  const renderContent = () => {
    if (user && cityInactive) {
      return (
        <ScreenMessage
          title="Acesso pausado"
          description={`O plano de ${
            user.cityName ?? user.name
          } está em pausa por causa de algumas pendências. Entre em contato com a Pegasus para resolver, e tudo volta de onde parou.`}
          note="Seus dados continuam guardados."
          illustration={<PausedTruckScene />}
          action={
            <Button
              buttonType="button"
              loading={isCheckingCity}
              onClick={checkCityAgain}
            >
              Verificar novamente
            </Button>
          }
        />
      );
    }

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
        <ScreenMessage
          title="Acesso restrito"
          description="Seu usuario nao possui permissao para acessar esta tela."
        />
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
      <div className="flex h-dvh overflow-hidden bg-background">
        {deveMostrarSidebar && (
          <>
            <Sidebar isOpen={isSidebarOpen} sections={menuSections} />
            <SidebarToggle
              isOpen={isSidebarOpen}
              onToggle={() => setIsSidebarOpen((prev) => !prev)}
            />
            <MobileSidebar
              open={isMobileMenuOpen}
              onOpenChange={setIsMobileMenuOpen}
              sections={menuSections}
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
    </AuthenticatedOnlyFeatureWrapper>
  );
}
