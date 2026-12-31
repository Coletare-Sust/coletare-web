import { format } from "date-fns";
import { ptBR } from "date-fns/locale";
import React from "react";
import useOneUser from "@hooks/queries/useOneUser";
import { Badge } from "@/components/ui/badge";

import { Extended } from "../types";

const InfoRow = ({ data }: { data: Extended }) => {
  const labelStyles = " font-medium ";
  const boxStyles = `min-h-[80px] min-w-0 px-5 py-3 border border-border flex flex-col justify-center gap-1 2xl:flex-row 2xl:items-center 2xl:justify-start 2xl:gap-8 `;

  const { data: requesterData } = useOneUser(data.createdById);

  const isOpen = !data.isResolved;
  const dateLabel = data.createdAt
    ? format(new Date(data.createdAt), "dd/MM/yyyy", { locale: ptBR })
    : "—";

  const handleClick = () => {
    if (isOpen) data.onClick();
  };

  return (
    <>
      {/* Celular e tablet: cartão empilhado */}
      <div
        role={isOpen ? "button" : undefined}
        tabIndex={isOpen ? 0 : undefined}
        onClick={handleClick}
        onKeyDown={(e) => {
          if (isOpen && (e.key === "Enter" || e.key === " ")) {
            e.preventDefault();
            data.onClick();
          }
        }}
        className={`flex flex-col gap-3 rounded-xl border border-border p-4 xl:hidden ${
          isOpen
            ? "cursor-pointer bg-accent active:bg-accent-strong dark:bg-muted"
            : "bg-background"
        }`}
      >
        <div className="flex items-center justify-between gap-3">
          <Badge variant={isOpen ? "warning" : "neutral"}>
            {isOpen ? "Aberto" : "Fechado"}
          </Badge>
          <span className="text-sm text-muted-foreground">{dateLabel}</span>
        </div>
        <p className="line-clamp-2 font-medium text-heading">
          {data.fullAddress}
        </p>
        <dl className="grid grid-cols-2 gap-3 text-sm">
          <div>
            <dt className="text-subtle-foreground">Solicitante</dt>
            <dd className="text-foreground [overflow-wrap:anywhere]">
              {requesterData?.name ?? "—"}
            </dd>
          </div>
          <div>
            <dt className="text-subtle-foreground">Tipo de resíduo</dt>
            <dd className="text-foreground">{data.residueType}</dd>
          </div>
        </dl>
      </div>

      {/* Desktop: linha em grade */}
      <div
        className={`hidden grid-cols-10 items-stretch transition-all xl:grid ${
          isOpen && "cursor-pointer hover:scale-[101%]"
        }`}
        onClick={handleClick}
      >
        <div className="col-span-1 flex items-center pr-4">
          <Badge variant={isOpen ? "warning" : "neutral"}>
            {isOpen ? "Aberto" : "Fechado"}
          </Badge>
        </div>

        <div
          className={
            boxStyles +
            " col-span-3 rounded-l-md " +
            `${isOpen ? "bg-accent dark:bg-muted" : "bg-background"}`
          }
        >
          <span className={labelStyles}>Local</span>
          <span className="line-clamp-2" title={data.fullAddress}>
            {data.fullAddress}
          </span>
        </div>
        <div
          className={
            boxStyles +
            `col-span-2 ${isOpen ? "bg-accent dark:bg-muted" : "bg-background"}`
          }
        >
          <span className={labelStyles}>Solicitante</span>
          <span className="line-clamp-2" title={requesterData?.name}>
            {requesterData?.name}
          </span>
        </div>
        <div
          className={
            boxStyles +
            `col-span-2 ${isOpen ? "bg-accent dark:bg-muted" : "bg-background"}`
          }
        >
          <span className={labelStyles}>Data</span>
          <span>{dateLabel}</span>
        </div>
        <div
          className={
            boxStyles +
            " col-span-2 rounded-r-md " +
            `${isOpen ? "bg-accent dark:bg-muted" : "bg-background"}`
          }
        >
          <span className={labelStyles}>
            Tipo de <br className="hidden 2xl:block" />
            Resíduo
          </span>
          <span>{data.residueType}</span>
        </div>
      </div>
    </>
  );
};

export default InfoRow;
