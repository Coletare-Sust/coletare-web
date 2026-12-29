import { UseFormRegisterReturn } from "react-hook-form";

export type AuthFieldProps = {
  id: string;
  label: string;
  type?: string;
  placeholder: string;
  autoComplete: string;
  inputMode?: "email" | "text";
  error?: string;
  register: UseFormRegisterReturn;
  trailing?: React.ReactNode;
};

export default function AuthField({
  id,
  label,
  type = "text",
  placeholder,
  autoComplete,
  inputMode,
  error,
  register,
  trailing
}: AuthFieldProps) {
  return (
    <div className="flex flex-col gap-1.5">
      <label htmlFor={id} className="text-[15px] font-medium text-brand-paper">
        {label}
      </label>
      <div className="relative">
        <input
          id={id}
          type={type}
          placeholder={placeholder}
          autoComplete={autoComplete}
          inputMode={inputMode}
          aria-invalid={!!error}
          aria-describedby={error ? `${id}-error` : undefined}
          className="h-14 w-full rounded-2xl border-2 border-transparent bg-brand-paper px-4 text-base text-brand-strong outline-none transition-colors placeholder:text-brand-muted focus:border-brand-mint focus:ring-4 focus:ring-brand-mint/40 aria-[invalid=true]:border-brand-alert"
          {...register}
        />
        {trailing}
      </div>
      {error && (
        <p
          id={`${id}-error`}
          role="alert"
          className="text-sm text-brand-alert-soft"
        >
          {error}
        </p>
      )}
    </div>
  );
}
