import { z } from "zod";

export default z.enum(["Ativo", "Inativo"], {
  error: "Escolha um status"
});
