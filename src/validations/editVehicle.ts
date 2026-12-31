import required from "@/common/validation/required";
import { z } from "zod";
import number from "@/common/validation/number";

export default z.object({
  name: z
    .string(required("Insira o nome do veículo"))
    .min(4, "Deve ter no mínimo 4 caracteres"),
  emission: number,
  consume: number,
  fuelType: z.string().optional(),
  carPlate: z
    .string(required("Campo obrigatório"))
    .min(7, { message: "A placa deve ter no mínimo 7 caracteres" })
});
