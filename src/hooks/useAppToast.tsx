import { toast } from "sonner";

let shown = 0;

/** A chave nova recomeça a barra de tempo quando a mesma notificação se repete. */
const withTimer = (message: string) => (
  <>
    {message}
    <span key={++shown} className="toast-timer" aria-hidden="true" />
  </>
);

/** Com `id`, repetir a mensagem atualiza a que já está na tela. */
const errorToast = (message: string, id?: string) => {
  toast.error(withTimer(message), { id });
};

const successToast = (message: string) => {
  toast.success(withTimer(message));
};

export { errorToast, successToast };
