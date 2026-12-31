import type { Timestamp } from "@/common/entities/timestamp";
import { ColorsOptions } from "./colors";

export type CityStatus = "Ativo" | "Inativo";

export interface UserEntity {
  id: string;
  name: string;
  role:
    | "admin"
    | "cityMember"
    | "vehicle"
    | "employee"
    | "citizen"
    | "platformAdmin";
  email: string | null;
  image: string | null;
  supportEmail: string | null;
  cityId: string | null;
  /** Nome da prefeitura; só para quem é da equipe dela. */
  cityName?: string | null;
  facilitatorName: string | null;
  color: ColorsOptions | null;
  carPlate: string | null;
  cpf: string | null;
  consume: string | null;
  emission: string | null;
  fuelType?: string | null;
  fullAddress: string | null;
  latitude: number | null;
  longitude: number | null;
  createdAt: Timestamp;
  updatedAt: Timestamp;
  calcData: {
    fuel: number | null;
    landfillDelivery: number | null;
    initialDate: Timestamp; // não pode ser null
  };
  tokens?: string[];
  /** Situação do município: só para a conta principal e a equipe dela. */
  status?: CityStatus;
  permissions?: string[];
}
