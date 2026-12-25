// The small page behind the link of a reminder email. No script, and the form posts to the server
// itself, so the Content-Security-Policy of the API allows it.
function page(title, body) {
  return `<!doctype html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="color-scheme" content="light dark">
<title>${title}</title>
<style>
body { margin: 0; padding: 32px 16px; font: 18px/1.5 system-ui, sans-serif; text-align: center; }
button { min-height: 48px; padding: 0 24px; font: inherit; font-weight: bold; cursor: pointer; }
</style>
</head>
<body>
<main>
<h1>${title}</h1>
${body}
</main>
</body>
</html>`;
}

// action is our own address with a token that was checked.
export const askPage = (action) =>
  page(
    'Turn off reminder emails?',
    `<p>Reminders inside Sweety stay as they are.</p>
<form method="post" action="${action}"><button>Turn off reminder emails</button></form>`
  );

export const donePage = () =>
  page(
    'Reminder emails are off',
    '<p>You can turn them on again in the settings of Sweety.</p>'
  );

export const badLinkPage = () =>
  page('This link does not work', '<p>You can turn reminder emails off in the settings of Sweety.</p>');
