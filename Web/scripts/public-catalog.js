/**
 * [SIC] Public Catalog Loader
 *
 * Lee los temas originales publicados desde Releven (`/api/core/tracks/public-catalog/?band=sic`).
 * Si la API responde con pistas publicadas, renderiza el indice vivo de pistas debajo de
 * `.release-grid` manteniendo la estetica editorial de [SIC] (monocromo + rojo tactico).
 * Si la API no esta disponible o devuelve 0 pistas, falla en silencio preservando las
 * tarjetas estaticas intactas.
 */
(() => {
  const grid = document.querySelector("[data-catalog-api], .sic-artifacts-field, .release-grid");
  if (!grid) return;

  const apiBase =
    (typeof window !== "undefined" && window.SIC_CATALOG_API) ||
    grid.getAttribute("data-catalog-api") ||
    "https://api.releven.cc";
  const bandSlug = grid.getAttribute("data-band-slug") || "sic";
  const endpoint = `${apiBase.replace(/\/+$/, "")}/api/core/tracks/public-catalog/?band=${encodeURIComponent(bandSlug)}`;

  function createTrackRow(track) {
    const li = document.createElement("li");
    li.className = "public-track-item";
    li.style.cssText =
      "display:flex;justify-content:space-between;align-items:baseline;gap:1rem;padding:0.65rem 0;border-bottom:1px solid rgba(18, 20, 24, 0.16);font-size:0.9rem;color:inherit;";

    const left = document.createElement("div");
    const title = document.createElement("strong");
    title.textContent = track.title || "";
    left.appendChild(title);

    const metaParts = [];
    if (track.release_format) metaParts.push(track.release_format);
    if (track.estimated_duration) metaParts.push(track.estimated_duration);
    if (track.bpm) metaParts.push(`${track.bpm} BPM`);
    if (track.key) metaParts.push(track.key);
    if (metaParts.length > 0) {
      const meta = document.createElement("span");
      meta.textContent = ` / ${metaParts.join(" · ")}`;
      meta.style.cssText = "opacity:0.72;font-size:0.78rem;letter-spacing:0.04em;color:inherit;";
      left.appendChild(meta);
    }

    li.appendChild(left);

    if (track.spotify_url) {
      const link = document.createElement("a");
      link.href = track.spotify_url;
      link.target = "_blank";
      link.rel = "noreferrer";
      link.textContent = "Spotify";
      link.setAttribute("data-event", "listen_spotify");
      link.setAttribute("data-track", track.title || "");
      link.style.cssText =
        "color:#d21f2b;text-decoration:none;font-size:0.78rem;letter-spacing:0.12em;text-transform:uppercase;white-space:nowrap;";
      li.appendChild(link);
    }

    return li;
  }

  async function hydratePublicCatalog() {
    try {
      const res = await fetch(endpoint, { headers: { Accept: "application/json" } });
      if (!res.ok) return;
      const data = await res.json();
      const tracks = Array.isArray(data?.tracks) ? data.tracks : [];
      if (tracks.length === 0) return;

      const existing = document.getElementById("sic-live-public-catalog");
      if (existing) existing.remove();

      const wrapper = document.createElement("div");
      wrapper.id = "sic-live-public-catalog";
      wrapper.style.cssText =
        "margin-top:2rem;padding-top:1.25rem;border-top:1px solid rgba(18, 20, 24, 0.16);color:inherit;";

      const label = document.createElement("p");
      label.className = "eyebrow";
      label.textContent = `Signal Index / ${tracks.length} tracks sincronizados via Releven`;
      label.style.cssText =
        "margin:0 0 0.75rem 0;font-size:0.72rem;letter-spacing:0.16em;text-transform:uppercase;opacity:0.75;color:inherit;";
      wrapper.appendChild(label);

      const list = document.createElement("ul");
      list.style.cssText = "list-style:none;margin:0;padding:0;";
      tracks.forEach((track) => list.appendChild(createTrackRow(track)));
      wrapper.appendChild(list);

      grid.insertAdjacentElement("afterend", wrapper);
    } catch {
      // Fallo silencioso: se conservan las tarjetas estaticas sin afectar la pagina.
    }
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", hydratePublicCatalog, { once: true });
  } else {
    hydratePublicCatalog();
  }
})();
