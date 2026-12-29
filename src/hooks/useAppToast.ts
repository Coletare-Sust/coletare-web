import { toast } from "sonner";

/** Com `id`, repetir a mensagem atualiza a que já está na tela. */
const errorToast = (message: string, id?: string) => {
  toast.error(message, { id });
};

const successToast = (message: string) => {
  toast.success(message);
};

export { errorToast, successToast };
