document.addEventListener('DOMContentLoaded', async () => {
  const client = window.rivalsAuth?.client;
  const featureLinks = [...document.querySelectorAll('.landing-feature a')].map(link => ({
    link, guestHref: link.getAttribute('href'),
    memberHref: new URL(link.href).searchParams.get('redirect')
  }));
  const render = session => {
    const signedIn = Boolean(session);
    document.querySelectorAll('[data-session-guest]').forEach(element => { element.hidden = signedIn; });
    document.querySelectorAll('[data-session-member]').forEach(element => { element.hidden = !signedIn; });
    featureLinks.forEach(({link, guestHref, memberHref}) => {
      link.setAttribute('href', signedIn && memberHref ? memberHref : guestHref);
    });
  };
  if (!client) { render(null); return; }
  let revision = 0;
  client.auth.onAuthStateChange((_event, session) => { revision++; render(session); });
  const current = revision;
  try {
    const {data, error} = await client.auth.getSession();
    if (current === revision) render(error ? null : data?.session);
  } catch { if (current === revision) render(null); }
});
