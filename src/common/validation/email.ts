import required from "@/common/validation/required";
import { z } from "zod";

export default z
  .string(required("Insira seu e-mail"))
  .email("Insira um e-mail válido")
  .transform((v) => v.trim());
