"use client";

import { useEffect, useId, useMemo, useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ChevronLeft, ChevronRight } from "lucide-react";

import {
  flattenLinks,
  type NavigationLink,
  type NavigationSection
} from "@molecules/MainHeader/constants";
import { brandColors } from "@/common/constants/brandColors";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger
} from "@/components/ui/accordion";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuTrigger
} from "@/components/ui/dropdown-menu";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle
} from "@/components/ui/sheet";
import {
  Tooltip,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger
} from "@/components/ui/tooltip";
import SidebarUser from "@molecules/SidebarUser/sidebarUser";
import { cn } from "@/utils";

type NavProps = {
  sections: NavigationSection[];
  collapsed?: boolean;
  onNavigate?: () => void;
};

/** Telas de rota com endereço próprio, fora de `/rotas`. */
const routeScreens = /^\/(criar-rota|rota)(\/|$)/;

function isLinkActive(pathname: string, url: string) {
  if (url === "/rotas" && routeScreens.test(pathname)) return true;
  return pathname === url || pathname.startsWith(`${url}/`);
}

function Brand({ collapsed }: { collapsed?: boolean }) {
  return (
    <Link
      href="/dashboard"
      aria-label="Coletapp"
      className={cn(
        "flex shrink-0 items-center overflow-hidden rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-brand-aqua",
        collapsed ? "h-11 w-10" : "h-11 w-40"
      )}
    >
      <Image
        src="/coletare-logo.png"
        alt="Coletapp"
        width={1200}
        height={320}
        priority
        className="h-10 w-auto max-w-none object-contain object-left dark:hidden"
      />
      <Image
        src="/coletare-logo-dark.png"
        alt="Coletapp"
        width={1200}
        height={318}
        className="hidden h-10 w-auto max-w-none object-contain object-left dark:block"
      />
    </Link>
  );
}

function itemClasses(active: boolean, collapsed?: boolean) {
  return cn(
    "relative flex min-h-12 w-full items-center rounded-xl px-3 py-3 text-left text-sm outline-none transition-colors focus-visible:ring-2 focus-visible:ring-brand-aqua",
    collapsed ? "justify-center" : "gap-3",
    active
      ? "bg-accent font-semibold text-heading before:absolute before:-left-3 before:top-2.5 before:h-7 before:w-1 before:rounded-full before:bg-brand-aqua"
      : "text-muted-foreground hover:bg-muted"
  );
}

/** Ícone, alerta e nome de um item. Subitens podem não ter ícone próprio. */
function ItemContent({
  link,
  collapsed
}: {
  link: NavigationLink;
  collapsed?: boolean;
}) {
  return (
    <>
      <span className="relative flex h-6 w-6 shrink-0 items-center justify-center">
        <Image
          src={link.icon(brandColors.deep)}
          alt=""
          width={22}
          height={22}
          className="dark:brightness-0 dark:invert"
        />
        {link.alertNumber > 0 && (
          <span className="absolute -right-3 -top-3 flex h-[22px] min-w-[22px] items-center justify-center rounded-full bg-destructive px-1.5 text-xs font-bold leading-none text-destructive-foreground ring-2 ring-card">
            {link.alertNumber > 99 ? "99+" : link.alertNumber}
          </span>
        )}
      </span>
      {!collapsed && (
        <span className="min-w-0 flex-1 truncate leading-normal">
          {link.label}
        </span>
      )}
    </>
  );
}

type SubMenuProps = {
  link: NavigationLink;
  activeUrl?: string;
  collapsed?: boolean;
  onNavigate?: () => void;
  renderLink: (link: NavigationLink) => React.ReactNode;
};

/**
 * Item com subitens: abre e fecha no próprio menu ou, com a sidebar recolhida,
 * em um menu ao lado.
 */
function SubMenu({
  link,
  activeUrl,
  collapsed,
  onNavigate,
  renderLink
}: SubMenuProps) {
  const children = link.children ?? [];
  const hasActive = flattenLinks(children).some(
    (child) => child.url === activeUrl
  );
  const [open, setOpen] = useState(hasActive ? link.url : "");

  // Fechado, o item mostra a soma dos alertas que estão dentro dele.
  const alerts = flattenLinks(children).reduce(
    (total, child) => total + Math.max(child.alertNumber, 0),
    0
  );

  if (collapsed) {
    return (
      <DropdownMenu modal={false}>
        <DropdownMenuTrigger
          aria-label={link.label}
          className={itemClasses(hasActive, collapsed)}
        >
          <ItemContent link={{ ...link, alertNumber: alerts }} collapsed />
        </DropdownMenuTrigger>
        <DropdownMenuContent
          side="right"
          align="start"
          sideOffset={10}
          className="z-[90] w-56 rounded-xl p-1"
        >
          <DropdownMenuLabel>{link.label}</DropdownMenuLabel>
          {flattenLinks(children).map((child) => (
            <DropdownMenuItem
              key={child.url}
              asChild
              className="min-h-11 cursor-pointer rounded-lg"
            >
              <Link
                href={child.url}
                onClick={onNavigate}
                aria-current={child.url === activeUrl ? "page" : undefined}
              >
                {child.label}
              </Link>
            </DropdownMenuItem>
          ))}
        </DropdownMenuContent>
      </DropdownMenu>
    );
  }

  return (
    <Accordion type="single" collapsible value={open} onValueChange={setOpen}>
      <AccordionItem value={link.url} className="border-0">
        <AccordionTrigger
          className={cn(
            itemClasses(false),
            "font-normal [&>svg]:h-4 [&>svg]:w-4"
          )}
        >
          <ItemContent link={{ ...link, alertNumber: open ? -1 : alerts }} />
        </AccordionTrigger>
        <AccordionContent className="pb-0 pl-6 pt-1">
          <ul aria-label={link.label} className="flex flex-col gap-1">
            {children.map(renderLink)}
          </ul>
        </AccordionContent>
      </AccordionItem>
    </Accordion>
  );
}

export function SidebarNav({ sections, collapsed, onNavigate }: NavProps) {
  const pathname = usePathname();
  const id = useId();

  const activeUrl = useMemo(() => {
    const matches = flattenLinks(sections.flatMap((section) => section.links))
      .filter((link) => isLinkActive(pathname, link.url))
      .sort((a, b) => b.url.length - a.url.length);
    return matches[0]?.url;
  }, [sections, pathname]);

  const renderLink = (link: NavigationLink): React.ReactNode => {
    if (link.children) {
      return (
        <li key={link.url}>
          <SubMenu
            // Chegar a um subitem por outro caminho recria o grupo, já aberto.
            key={String(
              flattenLinks(link.children).some(
                (child) => child.url === activeUrl
              )
            )}
            link={link}
            activeUrl={activeUrl}
            collapsed={collapsed}
            onNavigate={onNavigate}
            renderLink={renderLink}
          />
        </li>
      );
    }

    const active = link.url === activeUrl;

    const item = (
      <Link
        href={link.url}
        onClick={onNavigate}
        aria-current={active ? "page" : undefined}
        className={itemClasses(active, collapsed)}
      >
        <ItemContent link={link} collapsed={collapsed} />
      </Link>
    );

    if (!collapsed) return <li key={link.url}>{item}</li>;

    return (
      <li key={link.url}>
        <Tooltip>
          <TooltipTrigger asChild>{item}</TooltipTrigger>
          <TooltipContent side="right">{link.label}</TooltipContent>
        </Tooltip>
      </li>
    );
  };

  return (
    <TooltipProvider delayDuration={150}>
      <nav aria-label="Principal" className="flex flex-col">
        {sections.map((section, index) => {
          const titleId = `${id}-${index}`;

          return (
            <div key={section.title}>
              {/* Recolhida, o título não cabe: uma linha separa os grupos. */}
              {collapsed ? (
                index > 0 && <hr className="mx-1 my-3 border-divider" />
              ) : (
                <p
                  id={titleId}
                  className={cn(
                    "px-3 pb-1 text-xs font-semibold uppercase tracking-wider text-muted-foreground",
                    index > 0 && "pt-5"
                  )}
                >
                  {section.title}
                </p>
              )}
              <ul
                aria-label={collapsed ? section.title : undefined}
                aria-labelledby={collapsed ? undefined : titleId}
                className="flex flex-col gap-1"
              >
                {section.links.map(renderLink)}
              </ul>
            </div>
          );
        })}
      </nav>
    </TooltipProvider>
  );
}

type SidebarProps = {
  isOpen: boolean;
  sections: NavigationSection[];
};

type SidebarToggleProps = {
  isOpen: boolean;
  onToggle: () => void;
};

/**
 * Bolinha que sai da borda da sidebar, na altura do header/breadcrumb, para
 * recolher ou expandir o menu. Fica fora da sidebar (que corta o que passa da
 * borda) e acima do header.
 */
export function SidebarToggle({ isOpen, onToggle }: SidebarToggleProps) {
  return (
    <button
      type="button"
      onClick={onToggle}
      aria-label={isOpen ? "Recolher menu" : "Expandir menu"}
      aria-expanded={isOpen}
      className={cn(
        "fixed top-[18px] z-50 hidden h-7 w-7 items-center justify-center rounded-full border border-divider bg-card text-heading shadow-md outline-none transition-[left,background-color] duration-300 ease-in-out hover:bg-accent focus-visible:ring-2 focus-visible:ring-brand-aqua lg:flex",
        isOpen ? "left-[calc(18rem-14px)]" : "left-[calc(5rem-14px)]"
      )}
    >
      {isOpen ? <ChevronLeft size={16} /> : <ChevronRight size={16} />}
    </button>
  );
}

/**
 * Sidebar fixa na viewport (sempre com a altura da tela, independente do scroll
 * da página), visível apenas a partir de `lg`. O conteúdo da página precisa de
 * margem esquerda igual à largura dela (`lg:ml-20` recolhida, `lg:ml-72` aberta).
 * No celular use MobileSidebar.
 */
export default function Sidebar({ isOpen, sections }: SidebarProps) {
  return (
    <aside
      className={cn(
        "fixed inset-y-0 left-0 z-30 hidden h-dvh flex-col overflow-hidden border-r border-divider/60 bg-card transition-[width] duration-300 ease-in-out lg:flex",
        isOpen ? "w-72 px-6" : "w-20 px-4"
      )}
    >
      <div
        className={cn(
          "flex h-16 shrink-0 items-center",
          isOpen ? "justify-start" : "justify-center"
        )}
      >
        <Brand collapsed={!isOpen} />
      </div>

      <div className="min-h-0 flex-1 overflow-y-auto overflow-x-hidden px-1 pb-4 pt-3">
        <SidebarNav sections={sections} collapsed={!isOpen} />
      </div>

      <div className="mt-auto shrink-0 border-t border-divider/60 py-2">
        <SidebarUser collapsed={!isOpen} menuSide="right" />
      </div>
    </aside>
  );
}

type MobileSidebarProps = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  sections: NavigationSection[];
};

/** Gaveta de navegação para telas pequenas. Fecha ao trocar de rota. */
export function MobileSidebar({
  open,
  onOpenChange,
  sections
}: MobileSidebarProps) {
  const pathname = usePathname();

  useEffect(() => {
    onOpenChange(false);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [pathname]);

  return (
    <Sheet open={open} onOpenChange={onOpenChange}>
      <SheetContent side="left" className="gap-0 p-0">
        <SheetHeader className="px-6 pb-4 pt-5">
          <SheetTitle className="sr-only">Menu</SheetTitle>
          <SheetDescription className="sr-only">
            Navegação principal do Coletapp
          </SheetDescription>
          <Brand />
        </SheetHeader>
        <div className="min-h-0 flex-1 overflow-y-auto px-6 pb-6 pt-3">
          <SidebarNav
            sections={sections}
            onNavigate={() => onOpenChange(false)}
          />
        </div>
        <div className="mt-auto shrink-0 border-t border-divider/60 px-4 pb-[max(0.5rem,env(safe-area-inset-bottom))] pt-2">
          <SidebarUser menuSide="top" />
        </div>
      </SheetContent>
    </Sheet>
  );
}
