import { escapeHtml } from "./escapeHtml";

/** Identificador da imagem do topo, que a rota /api/email anexa à mensagem. */
export const EMAIL_BANNER_CID = "coletapp-banner";

const FONT =
  "font-family:'Work Sans','Segoe UI',Roboto,Helvetica,Arial,sans-serif;";

type EmailContent = {
  title: string;
  paragraphs: string[];
  detail: { label: string; value?: string };
  action: { label: string; url: string };
};

/**
 * E-mail na identidade do Coletapp, igual aos que o backend envia (email-layout.html).
 * Recebe texto puro: tudo é escapado aqui. Tabelas e estilos nas tags porque Outlook e Gmail
 * ignoram boa parte do CSS.
 */
export function emailLayout({
  title,
  paragraphs,
  detail,
  action
}: EmailContent): string {
  const url = escapeHtml(action.url);
  const text = paragraphs
    .map(
      (paragraph) =>
        `<p style="${FONT}margin:0 0 16px;font-size:16px;line-height:26px;color:#4D534C;">${escapeHtml(
          paragraph
        )}</p>`
    )
    .join("");

  return `<!DOCTYPE html>
<html lang="pt-BR">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <meta name="color-scheme" content="light only" />
  <title>${escapeHtml(title)}</title>
</head>
<body style="margin:0;padding:0;background-color:#E8F1F1;">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="#E8F1F1"><tr><td align="center" style="padding:32px 16px;">
  <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" bgcolor="#FFFFFF" style="max-width:560px;background-color:#FFFFFF;border-radius:16px;overflow:hidden;">
    <tr><td style="font-size:0;line-height:0;">
      <img src="cid:${EMAIL_BANNER_CID}" alt="Coletapp" width="560" style="display:block;width:100%;max-width:560px;height:auto;border:0;" />
    </td></tr>
    <tr><td style="padding:12px 32px 40px;">
      <h1 style="${FONT}margin:0 0 16px;font-size:26px;line-height:34px;font-weight:700;color:#004A55;">${escapeHtml(
        title
      )}</h1>
      ${text}
      <table role="presentation" width="100%" cellpadding="0" cellspacing="0" border="0" style="margin:8px 0 24px;"><tr><td bgcolor="#E8F1F1" style="padding:16px 20px;background-color:#E8F1F1;border-radius:12px;">
        <p style="${FONT}margin:0;font-size:13px;line-height:20px;color:#6A6F69;">${escapeHtml(
          detail.label
        )}</p>
        <p style="${FONT}margin:0;font-size:16px;line-height:24px;font-weight:600;color:#004A55;">${escapeHtml(
          detail.value
        )}</p>
      </td></tr></table>
      <table role="presentation" cellpadding="0" cellspacing="0" border="0"><tr><td align="center" bgcolor="#004A55" style="background-color:#004A55;border-radius:8px;">
        <a href="${url}" style="${FONT}display:inline-block;padding:14px 32px;font-size:16px;line-height:24px;font-weight:600;color:#FFFFFF;text-decoration:none;border-radius:8px;">${escapeHtml(
          action.label
        )}</a>
      </td></tr></table>
    </td></tr>
    <tr><td align="center" bgcolor="#004A55" style="padding:24px 32px;background-color:#004A55;">
      <p style="${FONT}margin:0;font-size:14px;line-height:20px;font-weight:600;color:#FFFFFF;">Coletapp · Pegasus Ambiental</p>
    </td></tr>
  </table>
</td></tr></table>
</body>
</html>`;
}
