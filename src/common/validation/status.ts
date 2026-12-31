import { z } from "zod";

export default z.enum(["Ativo", "Inativo"], {
  required_error: "Escolha um status"
});
