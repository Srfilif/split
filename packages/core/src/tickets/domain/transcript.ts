/**
 * Transcript HTML puro: recibe mensajes ya normalizados (la fachada
 * pagina la API de Discord) y devuelve el documento.
 */

export interface TranscriptMessage {
    authorTag: string;
    authorId: string;
    isBot: boolean;
    avatarUrl: string;
    content: string;
    createdTimestamp: number;
    attachments: Array<{ url: string; name: string }>;
}

export interface TranscriptInput {
    ticketNumber: number;
    guildName: string;
    channelName: string;
    creatorTag: string;
    openedAt: Date;
    closeReason: string;
    messages: TranscriptMessage[];
}

function esc(value: string): string {
    return value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}

export function renderTranscriptHtml(input: TranscriptInput): string {
    const rows = input.messages
        .map((message) => {
            const time = new Date(message.createdTimestamp).toISOString();
            const avatar = message.avatarUrl.replace(/"/g, '&quot;');
            const content = message.content
                ? esc(message.content).replace(/\n/g, '<br>')
                : '<em>(sin contenido de texto)</em>';
            const attachments =
                message.attachments.length > 0
                    ? `<div class="atts">${message.attachments.map((a) => `<a href="${esc(a.url)}">📎 ${esc(a.name)}</a>`).join(' ')}</div>`
                    : '';
            const bot = message.isBot ? '<span class="bot">BOT</span>' : '';

            return `
            <div class="msg">
              <img src="${avatar}" alt="">
              <div>
                <div class="meta"><strong>${esc(message.authorTag)}</strong> ${bot} <span class="time">${time}</span></div>
                <div class="body">${content}</div>
                ${attachments}
              </div>
            </div>`;
        })
        .join('\n');

    return `<!DOCTYPE html>
<html lang="es">
<head>
<meta charset="utf-8">
<title>Transcript — Ticket #${input.ticketNumber} (${esc(input.guildName)})</title>
<style>
  body { background: #1e1f22; color: #dbdee1; font-family: 'Segoe UI', Arial, sans-serif; margin: 0; padding: 24px; }
  .header { background: #2b2d31; border-radius: 8px; padding: 16px 20px; margin-bottom: 24px; }
  .header h1 { margin: 0 0 8px; font-size: 20px; color: #fff; }
  .header p { margin: 2px 0; font-size: 13px; color: #b5bac1; }
  .msg { display: flex; gap: 12px; padding: 8px 12px; border-radius: 6px; }
  .msg:hover { background: #2b2d31; }
  .msg img { width: 40px; height: 40px; border-radius: 50%; flex-shrink: 0; }
  .meta { font-size: 13px; color: #b5bac1; }
  .meta strong { color: #fff; font-size: 14px; }
  .time { font-size: 11px; color: #80848e; }
  .body { font-size: 14px; line-height: 1.4; word-wrap: break-word; }
  .atts a { color: #00a8fc; font-size: 13px; margin-right: 8px; }
  .bot { background: #5865f2; color: #fff; border-radius: 3px; font-size: 10px; padding: 1px 4px; vertical-align: middle; }
</style>
</head>
<body>
  <div class="header">
    <h1>🎫 Ticket #${input.ticketNumber} — ${esc(input.guildName)}</h1>
    <p><strong>Canal:</strong> #${esc(input.channelName)}</p>
    <p><strong>Creado por:</strong> ${esc(input.creatorTag)}</p>
    <p><strong>Abierto:</strong> ${input.openedAt.toISOString()}</p>
    <p><strong>Razón de cierre:</strong> ${esc(input.closeReason)}</p>
    <p><strong>Mensajes:</strong> ${input.messages.length}</p>
  </div>
  ${rows}
</body>
</html>`;
}

export function transcriptFilename(ticketNumber: number): string {
    return `transcript-ticket-${String(ticketNumber).padStart(4, '0')}.html`;
}
