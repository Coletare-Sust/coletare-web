import required from "@/common/validation/required";
import { z } from "zod";

import name from "@/common/validation/name";

export default z.object({
  name,
  cpf: z
    .string(required("Campo obrigatório"))
    .min(11, { message: "A placa deve ter no mínimo 11 caracteres" })
});
