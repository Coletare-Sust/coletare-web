import { useLayoutEffect, useRef } from "react";
import { twMerge } from "tailwind-merge";

import { applyMask, maskEdit } from "@/utils/inputMask";

import { InputProps } from "./types";

const Input = ({
  type = "text",
  placeholder,
  formRegister,
  name,
  className,
  onChange,
  value,
  mask = "",
  onBlur,
  disabled
}: InputProps) => {
  const inputRef = useRef<HTMLInputElement | null>(null);
  const lastValue = useRef("");
  const field = formRegister ? formRegister(name, { required: true }) : {};

  // O formulário escreve direto no campo (ao editar um cadastro, por exemplo).
  useLayoutEffect(() => {
    const input = inputRef.current;
    if (!mask || !input) return;
    const masked = applyMask(input.value, mask);
    if (masked !== input.value) input.value = masked;
    lastValue.current = masked;
  });

  const handleChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const input = event.target;
    if (mask) {
      const edit = maskEdit(
        {
          value: input.value,
          cursor: input.selectionStart ?? input.value.length,
          previousValue: lastValue.current,
          inputType: (event.nativeEvent as InputEvent).inputType
        },
        mask
      );
      input.value = edit.value;
      input.setSelectionRange(edit.cursor, edit.cursor);
      lastValue.current = edit.value;
    }
    (field.onChange ?? onChange)?.(event);
  };

  return (
    <input
      disabled={disabled}
      className={twMerge(
        "h-11 w-full rounded-lg border border-input bg-card px-4 py-2 text-heading outline-none focus:border-greenDark-400 disabled:cursor-not-allowed disabled:opacity-50 focus:dark:border-heading",
        className
      )}
      type={type}
      step="0.010"
      placeholder={placeholder}
      id={name}
      value={value}
      {...field}
      name={name}
      ref={(element) => {
        inputRef.current = element;
        field.ref?.(element);
      }}
      onChange={handleChange}
      onBlur={onBlur}
    />
  );
};

export default Input;
