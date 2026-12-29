import { useState } from "react";
import { Eye, EyeOff } from "lucide-react";

import AuthField, { AuthFieldProps } from ".";

/** Campo de senha com o botão de mostrar e ocultar. */
export default function PasswordField(
  props: Omit<AuthFieldProps, "type" | "trailing" | "inputMode">
) {
  const [showPassword, setShowPassword] = useState(false);

  return (
    <AuthField
      {...props}
      type={showPassword ? "text" : "password"}
      trailing={
        <button
          type="button"
          onClick={() => setShowPassword((v) => !v)}
          aria-label={showPassword ? "Ocultar senha" : "Mostrar senha"}
          aria-pressed={showPassword}
          className="absolute right-1 top-1/2 flex h-12 w-12 -translate-y-1/2 items-center justify-center rounded-xl text-brand-ink outline-none focus-visible:ring-4 focus-visible:ring-brand-aqua/50"
        >
          {showPassword ? <EyeOff size={20} /> : <Eye size={20} />}
        </button>
      }
    />
  );
}
