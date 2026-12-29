"use client";

import { useRouter } from "next/navigation";
import { useMutation, useQueryClient } from "@tanstack/react-query";
import Image from "next/image";
import { Marker, Polyline } from "@react-google-maps/api";
import ThemedMap from "@atoms/ThemedMap/themedMap";
import { useState } from "react";

import Button from "@atoms/Button/button";
import { deleteRoute } from "@/store/services/route";
import { errorToast } from "@/hooks/useAppToast";
import useAuth from "@/hooks/useAuth";
import useProfile from "@/hooks/queries/useProfile";
import ConfirmationModal from "@molecules/ConfirmationModal/confirmationModal";

import { RouteProps } from "./types";
import RouteInfoCard from "../RouteInfoCard/routeInfoCard";
import { hasPermission } from "@/common/accessControl/permissions";

const RouteComponent = ({
  closeItem,
  route,
  routeDays,
  isAdmin
}: RouteProps) => {
  const fallbackCenter = route.waypoints[0] ?? { lat: -8.047, lng: -34.945 };
  const [, setMap] = useState<google.maps.Map>();
  const [path, setPath] = useState<google.maps.LatLngLiteral[]>([]);
  const [isDeleteModalOpen, setIsDeleteModalOpen] = useState(false);
  const queryClient = useQueryClient();
  const { userUid } = useAuth();
  const { data: user } = useProfile(userUid);
  const router = useRouter();
  const mutationDelete = useMutation(
    async () => {
      return await deleteRoute(route.id);
    },
    {
      onSuccess: () => {
        queryClient.invalidateQueries(["routes"]);
        closeItem();
      },
      onError: (err: Error) => {
        errorToast(err?.message || "Não foi possível excluir a rota.");
      }
    }
  );

  const onMapLoad = (map: google.maps.Map) => {
    setMap(map);
    if (route.polylinePoints && route.polylinePoints.length > 0) {
      setPath(route.polylinePoints);
      return;
    }

    if (route.polyline && route.waypoints.length <= 27) {
      const decodedPath = google.maps.geometry.encoding.decodePath(
        route.polyline
      );
      setPath(decodedPath.map((p) => ({ lat: p.lat(), lng: p.lng() })));
    }
  };

  const handleDelete = async () => {
    // O erro já é exibido em onError.
    await mutationDelete.mutateAsync().catch(() => undefined);
  };

  return (
    <div className="grid grid-cols-1 gap-6 xl:grid-cols-4 xl:gap-10">
      <div className="flex flex-col gap-6 xl:col-span-1 xl:gap-16">
        <RouteInfoCard
          days={route.days}
          period={route.period}
          residueType={route.residueType}
          routeName={route.name}
          routeDays={routeDays}
        />
        {isAdmin ? (
          <Button onClick={() => router.push(`/rotas/${route.id}`)}>
            Detalhes da rota
          </Button>
        ) : (
          <div className="flex flex-wrap items-center justify-between gap-3">
            {hasPermission(user, "ROUTE_UPDATE") && (
              <Button
                variant="outline"
                onClick={() =>
                  router.push(`/criar-rota?isEdit=true&routeId=${route.id}`)
                }
              >
                Editar rota
              </Button>
            )}
            {hasPermission(user, "ROUTE_DELETE") && (
              <Button
                variant="destructive"
                onClick={() => setIsDeleteModalOpen(true)}
              >
                Excluir rota
              </Button>
            )}
          </div>
        )}
      </div>
      <div className="flex h-[320px] w-full items-start justify-between gap-3 sm:h-[420px] xl:col-span-3 xl:h-[518px]">
        <div className="relative flex h-full min-w-0 flex-1 xl:w-[95%] xl:flex-none">
          <>
            <ThemedMap
              onLoad={onMapLoad}
              mapContainerStyle={{ width: "100%", height: "100%" }}
              center={path[0] ?? fallbackCenter}
              zoom={15}
            >
              {path.length > 1 && (
                <Polyline
                  path={path}
                  options={{
                    strokeColor: "#00ADB4",
                    strokeOpacity: 1,
                    strokeWeight: 4
                  }}
                />
              )}
              {route.waypoints.map((waypoint, index) => (
                <Marker
                  key={index}
                  position={waypoint}
                  label={{
                    text: String(index + 1),
                    color: "white",
                    fontSize: "12px"
                  }}
                  // icon={{
                  //   url: "/map-marker.svg",
                  //   scaledSize: new google.maps.Size(30, 30)
                  // }}
                />
              ))}
            </ThemedMap>
          </>
        </div>
        <Image
          width={20}
          height={13}
          src="/icon-chevron-up.svg"
          alt="Seta"
          className="cursor-pointer dark:invert"
          onClick={closeItem}
        />
      </div>
      <ConfirmationModal
        destructive
        title="Tem certeza que deseja deletar essa rota?"
        description="Essa ação não poderá ser desfeita."
        isOpen={isDeleteModalOpen}
        onOpenChange={setIsDeleteModalOpen}
        onConfirm={handleDelete}
      />
    </div>
  );
};

export default RouteComponent;
