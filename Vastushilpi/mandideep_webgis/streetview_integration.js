"use strict";
(() => {
  const base = "public/streetview/";
  const panel = document.querySelector("#streetview-panel");
  const frame = document.querySelector("#streetview-frame");
  const fullPage = document.querySelector("#streetview-new-tab");
  const toggle = document.querySelector("#streetview-toggle");
  const status = document.querySelector("#streetview-status");
  let records = [];
  let loading = false;
  let selectedId = "";

  function routeFeatures(items) {
    const features = [];
    let segment = [];
    let previous = null;
    const flush = () => {
      if (segment.length > 1) features.push({
        type: "Feature", properties: {}, geometry: {type: "LineString", coordinates: segment}
      });
      segment = [];
    };
    for (const item of items.filter(r => r.type === "photo" && r.gps)) {
      if (previous) {
        const seconds = (new Date(item.time) - new Date(previous.time)) / 1000;
        const metres = Math.hypot(
          (item.gps[0] - previous.gps[0]) * 110540,
          (item.gps[1] - previous.gps[1]) * 102400
        );
        if (item.time.slice(0, 10) !== previous.time.slice(0, 10) || seconds > 180 || metres > 250) flush();
      }
      segment.push([item.gps[1], item.gps[0]]);
      previous = item;
    }
    flush();
    return {type: "FeatureCollection", features};
  }

  function setVisible(visible) {
    for (const id of ["streetview-route", "streetview-points", "streetview-selected"]) {
      if (map.getLayer(id)) map.setLayoutProperty(id, "visibility", visible ? "visible" : "none");
    }
  }

  function selectOnMap(item, moveMap = true) {
    if (!item?.gps || !map.getSource("streetviewSelection")) return;
    map.getSource("streetviewSelection").setData({
      type: "FeatureCollection",
      features: [{type: "Feature", properties: {}, geometry: {type: "Point", coordinates: [item.gps[1], item.gps[0]]}}]
    });
    if (moveMap) map.easeTo({center: [item.gps[1], item.gps[0]], zoom: Math.max(map.getZoom(), 15), duration: 450});
  }

  function showViewer(id = "") {
    selectedId = id;
    const hash = id ? "#" + encodeURIComponent(id) : "";
    fullPage.href = base + "index.html" + hash;
    const url = base + "index.html?embed=1" + hash;
    if (frame.getAttribute("src") !== url) frame.src = url;
    panel.hidden = false;
    const item = records.find(r => r.id === id);
    if (item) selectOnMap(item);
  }

  function closeViewer() { panel.hidden = true; }

  async function loadStreetView() {
    if (loading || map.getSource("streetviewCaptures") || !map.isStyleLoaded()) return;
    loading = true;
    try {
      const response = await fetch(base + "media.json", {cache: "no-store"});
      if (!response.ok) throw Error("capture data returned " + response.status);
      records = await response.json();
      const points = records.filter(r => r.gps).map(r => ({
        type: "Feature",
        properties: {id: r.id, type: r.type, time: r.time},
        geometry: {type: "Point", coordinates: [r.gps[1], r.gps[0]]}
      }));
      map.addSource("streetviewRoutes", {type: "geojson", data: routeFeatures(records)});
      map.addSource("streetviewCaptures", {type: "geojson", data: {type: "FeatureCollection", features: points}});
      map.addSource("streetviewSelection", {type: "geojson", data: {type: "FeatureCollection", features: []}});
      map.addLayer({id: "streetview-route", type: "line", source: "streetviewRoutes", paint: {"line-color": "#26dbad", "line-width": 2, "line-opacity": .9}});
      map.addLayer({id: "streetview-points", type: "circle", source: "streetviewCaptures", paint: {
        "circle-color": ["match", ["get", "type"], "video", "#ffcf65", "#26dbad"],
        "circle-radius": ["interpolate", ["linear"], ["zoom"], 10, 1.5, 15, 2.5, 18, 4],
        "circle-stroke-color": "#06222d", "circle-stroke-width": .7,
        "circle-opacity": .94
      }});
      map.addLayer({id: "streetview-selected", type: "circle", source: "streetviewSelection", paint: {
        "circle-color": "#ffffff", "circle-opacity": .12,
        "circle-radius": 7, "circle-stroke-color": "#ffffff", "circle-stroke-width": 2
      }});
      setVisible(toggle.checked);
      map.on("click", "streetview-points", event => {
        const id = event.features?.[0]?.properties?.id;
        if (id) showViewer(id);
      });
      map.on("mouseenter", "streetview-points", () => { map.getCanvas().style.cursor = "pointer"; });
      map.on("mouseleave", "streetview-points", () => { map.getCanvas().style.cursor = ""; });
      status.textContent = `${points.length} mapped captures ready · click a point to open 360 view.`;
    } catch (error) {
      status.textContent = "Street View unavailable: " + error.message;
    } finally {
      loading = false;
    }
  }

  map.on("load", loadStreetView);
  if (map.isStyleLoaded()) loadStreetView();
  map.on("idle", () => {
    if (!map.getLayer("streetview-points")) return;
    const layers = map.getStyle()?.layers || [];
    if (layers[layers.length - 1]?.id !== "streetview-selected") {
      map.moveLayer("streetview-route");
      map.moveLayer("streetview-points");
      map.moveLayer("streetview-selected");
    }
  });
  toggle.addEventListener("change", () => setVisible(toggle.checked));
  document.querySelector("#streetview-open").addEventListener("click", () => showViewer(selectedId));
  document.querySelector("#streetview-close").addEventListener("click", closeViewer);
  document.addEventListener("keydown", event => { if (event.key === "Escape" && !panel.hidden) closeViewer(); });
  document.querySelector("#streetview-fit").addEventListener("click", () => {
    const day = records.filter(r => r.gps && r.time.startsWith("2026-12-30"));
    if (!day.length) return;
    const bounds = new maplibregl.LngLatBounds();
    for (const item of day) bounds.extend([item.gps[1], item.gps[0]]);
    map.fitBounds(bounds, {padding: 50, maxZoom: 16});
  });
  window.addEventListener("message", event => {
    if (event.origin !== location.origin || event.source !== frame.contentWindow) return;
    if (event.data?.type === "streetview-close") { closeViewer(); return; }
    if (event.data?.type !== "streetview-select") return;
    const item = records.find(r => r.id === event.data.id);
    if (item) {
      selectedId = item.id;
      fullPage.href = base + "index.html#" + encodeURIComponent(item.id);
      selectOnMap(item);
    }
  });
})();
