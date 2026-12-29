import { InfoCardProps } from "./types";

const InfoCard = ({ infos }: InfoCardProps) => {
  return (
    <div className="rounded-lg border border-heading dark:border-border">
      {infos.map((info, index) => {
        return (
          <div
            key={index}
            className="grid w-full grid-cols-1 items-center gap-1 border-b border-heading p-4 last:border-b-0 dark:border-border sm:max-w-[425px] sm:grid-cols-2 sm:gap-6 lg:gap-20"
          >
            <span className="text-base font-medium text-heading sm:text-xl">
              {info.label}
            </span>
            <span className="line-clamp-4 text-foreground [overflow-wrap:anywhere]">
              {info.value}
            </span>
          </div>
        );
      })}
    </div>
  );
};

export default InfoCard;
