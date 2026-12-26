// Return counts reuse the random browser ID already used for presence.
export function track(event, visit) {
  fetch("/api/activity", {
    method: "POST",
    keepalive: true,
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ event, visit }),
  }).catch(() => {});
}
const lifetime = 24 * 60 * 60 * 1000;
let returning = false;
let counted = false;
let referral;
export function observeVisit() {
  try {
    const prior = sessionStorage.getItem("returning");
    returning =
      prior === null ? !!localStorage.getItem("visitor") : prior === "true";
    sessionStorage.setItem("returning", String(returning));
    if (returning && !counted) {
      const visitor = JSON.parse(localStorage.getItem("visitor"));
      if (visitor) track("returning", visitor);
      counted = true;
    }
    referral = JSON.parse(sessionStorage.getItem("referral"));
    if (referral?.expires <= Date.now()) referral = null;
    const via = new URLSearchParams(location.search).get("via");
    const invite = /^#\/g\/[a-f\d-]{36}$/i.test(location.hash);
    if (!referral && (invite || ["story", "college"].includes(via))) {
      referral = { visit: crypto.randomUUID(), expires: Date.now() + lifetime };
      sessionStorage.setItem("referral", JSON.stringify(referral));
      track("referral", referral.visit);
    }
  } catch {
    /* Storage is optional for anonymous visitors. */
  }
}
export function attribution() {
  return {
    returning,
    visit: referral?.expires > Date.now() ? referral.visit : undefined,
  };
}
