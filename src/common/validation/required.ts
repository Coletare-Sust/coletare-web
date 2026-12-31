/** Mensagem para campo ausente; os demais erros seguem as regras de cada schema. */
export default function required(message: string) {
  return {
    error: (issue: { input?: unknown }) =>
      issue.input === undefined ? message : undefined
  };
}
