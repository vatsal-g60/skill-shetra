const pages = {
  home: "/", login: "/login", signup: "/signup", marketplace: "/marketplace", community: "/community",
  leaderboard: "/leaderboard", dashboard: "/dashboard", wallet: "/wallet",
  activate: "/activate", reset: "/reset-password", forgot: "/forgot-password", students: "/admin/students",
  "admin-disputes": "/admin/disputes",
  payments: "/how-payments-work",
};

const detailPages = {
  "service-detail": "/services", "order-detail": "/orders",
  "question-detail": "/questions", profile: "/profile",
};

export function pathFor(page, id) {
  if (Object.hasOwn(detailPages, page) && id != null) {
    return detailPages[page] + "/" + encodeURIComponent(id);
  }
  return pages[page];
}

export function currentRoute() {
  const path = window.location.pathname.replace(/\/+$/, "") || "/";
  if (path === "/home") return { page: "home" };
  for (const [page, url] of Object.entries(pages)) {
    if (path === url) return { page };
  }
  for (const [page, prefix] of Object.entries(detailPages)) {
    const [base, id, extra] = path.slice(1).split("/");
    if ("/" + base === prefix && id && extra === undefined) {
      try { return { page, pageParam: decodeURIComponent(id) }; }
      catch { break; }
    }
  }
  return { page: "unavailable" };
}
