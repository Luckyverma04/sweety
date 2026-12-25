// The look of every email from Sweety. Mail programs know only old HTML: tables, and each colour
// written beside its text. The <style> adds the dark colours where a program knows them. Nothing is
// loaded from the internet, because a picture could tell when and where an email was opened.
const FONT = "font-family:-apple-system,'Segoe UI',Roboto,Helvetica,Arial,sans-serif";

const DARK_COLOURS = `@media (prefers-color-scheme: dark) {
  .page { background: #0c1517 !important; }
  .card { background: #131f22 !important; border-color: #26383c !important; }
  .top { background: #0b2f2e !important; }
  .ink { color: #e8f0ef !important; }
  .soft { color: #a3b5b8 !important; }
  .code { background: #17383a !important; color: #86dccf !important; }
}`;

// The 4 dots on an arc of Logo.jsx, as letters, because many programs hide pictures.
const LOGO = [10, 0, 0, 10]
  .map(
    (top) =>
      `<td valign="top" style="padding:${top}px 1px 0;font-size:20px;line-height:16px;color:#7fdccd">&#9679;</td>`
  )
  .join('');

function paragraph(look, style, text) {
  return `<p class="${look}" style="margin:0 0 16px;${style}">${text}</p>`;
}

// Our own address only: nothing that a person typed may be a link.
const linkLine = ({ url, label }) =>
  paragraph(
    'soft',
    'font-size:15px;line-height:23px',
    `<a class="ink" href="${url}" style="color:#13252b">${label}</a>`
  );

const codeBox = (code) =>
  paragraph(
    'code',
    'padding:18px 8px;border-radius:12px;background:#dff0ed;color:#08544d;' +
      'font-family:Menlo,Consolas,monospace;font-size:36px;line-height:44px;font-weight:bold;' +
      'letter-spacing:8px;text-align:center',
    code
  );

function buildBody({ title, intro, code, notes, link }) {
  return [
    `<h1 class="ink" style="margin:0 0 12px;font-size:26px;line-height:32px;color:#13252b">${title}</h1>`,
    paragraph('ink', 'font-size:17px;line-height:26px;color:#13252b', intro),
    code ? codeBox(code) : '',
    ...notes.map((note) =>
      paragraph('soft', 'font-size:15px;line-height:23px;color:#4d6067', note)
    ),
    link ? linkLine(link) : '',
  ].join('\n');
}

function buildHtml(content) {
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="light dark">
<meta name="format-detection" content="telephone=no">
<title>${content.subject}</title>
<style>
${DARK_COLOURS}
</style>
</head>
<body class="page" style="margin:0;padding:0;background:#f3f7f7">
<table class="page" role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f3f7f7">
<tr><td align="center" style="padding:24px 12px">
<table class="card" role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:600px;background:#ffffff;border:1px solid #dbe4e4;border-radius:16px;border-collapse:separate;overflow:hidden">
<tr><td class="top" style="padding:22px 28px;background:#0a4b46">
<table role="presentation" cellpadding="0" cellspacing="0"><tr>${LOGO}
<td style="padding-left:12px;${FONT};font-size:22px;line-height:28px;font-weight:bold;color:#ffffff">Sweety</td></tr></table>
</td></tr>
<tr><td style="padding:28px 28px 12px;${FONT}">
${buildBody(content)}
</td></tr>
</table>
</td></tr>
</table>
</body>
</html>`;
}

// The words must all be our own. Anyone can register another person's address with a name that is an
// advertisement or a bad link, so nothing that a person typed belongs in an email.
export function buildEmail(content) {
  const { subject, title, intro, code, notes, link } = content;
  const linkText = link && `${link.label}: ${link.url}`;
  const text = [title, intro, code, ...notes, linkText].filter(Boolean).join('\n\n');
  return { subject, html: buildHtml(content), text };
}
