// The program was called SoundDeck up to v0.3.1, and its site was sounddeck.lucashdo.com. Links to it
// are still out there, in the installers up to v0.4.0 too, so the domain stays attached and each page of
// it sends the visitor to the same page of chimer.lucashdo.com. Everything else is the static site.
// `public/_redirects` can't do it: it doesn't see the domain.
const OLD_HOST = 'sounddeck.lucashdo.com';
const HOST = 'chimer.lucashdo.com';

export default {
  fetch(request, env) {
    const url = new URL(request.url);
    if (url.hostname !== OLD_HOST) return env.ASSETS.fetch(request);
    // Old links say /download, and the page is /download/: one step instead of two.
    const slash = /(\/|\.\w+)$/.test(url.pathname) ? '' : '/';
    return Response.redirect(`https://${HOST}${url.pathname}${slash}${url.search}`, 301);
  },
};
