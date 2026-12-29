import { twMerge } from "tailwind-merge";
import {
  Accordion,
  AccordionContent,
  AccordionItem,
  AccordionTrigger
} from "@/components/ui/accordion";
import { AccordionChildrenProps } from "./types";

export function AccordionChildren({
  items,
  triggerClassName,
  contentClassName,
  itemClassName,
  openItem,
  setOpenItem
}: AccordionChildrenProps) {
  return (
    <Accordion
      type="single"
      collapsible
      className="w-full"
      value={openItem}
      onValueChange={setOpenItem}
    >
      {items?.map((item, key) => (
        <AccordionItem
          key={key}
          value={`item-${key} `}
          className={itemClassName}
        >
          <AccordionTrigger
            className={twMerge(
              "relative my-0 flex flex-col items-stretch gap-3 rounded-[8px] bg-accent p-4 pr-12 text-left text-foreground data-[state=open]:rounded-b-none dark:bg-muted xl:flex-row xl:items-center xl:justify-between xl:gap-4 xl:pr-4 [&>svg]:absolute [&>svg]:right-3 [&>svg]:top-4 [&>svg]:h-6 [&>svg]:w-6 xl:[&>svg]:static xl:[&>svg]:h-8 xl:[&>svg]:w-8",
              triggerClassName,
              item.triggerClassName
            )}
          >
            <h2 className="w-full text-left text-lg font-bold [overflow-wrap:anywhere] sm:text-xl xl:w-[300px] xl:max-w-full xl:text-[24px]">
              {item.title}
            </h2>
            {item.properties.map((property, key) => (
              <span
                className="flex min-w-0 flex-col items-start gap-0.5 tracking-wide xl:flex-row xl:items-center xl:gap-4"
                key={key}
              >
                <span className="text-sm font-semibold xl:text-base">
                  {property.prop}
                </span>
                <span className="text-[14px] [overflow-wrap:anywhere]">
                  {property.answer}
                </span>
              </span>
            ))}
          </AccordionTrigger>
          <AccordionContent
            className={twMerge(
              `rounded-b-[8px] border`,
              contentClassName,
              item.contentClassName
            )}
          >
            {item.children}
          </AccordionContent>
        </AccordionItem>
      ))}
    </Accordion>
  );
}
