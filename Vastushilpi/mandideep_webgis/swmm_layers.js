(function(){
  const layers={
    nodes:{file:"mandideep_swmm_nodes_wgs84.geojson",ids:["swmm-nodes"]},
    conduits:{file:"mandideep_swmm_conduits_wgs84.geojson",ids:["swmm-conduits-casing","swmm-conduits"]},
    catchments:{file:"mandideep_swmm_catchments_wgs84.geojson",ids:["swmm-catchments-fill","swmm-catchments-line"]},
    widthSources:{file:"mandideep_swmm_width_sources_wgs84.geojson",ids:["swmm-width-sources-fill","swmm-width-sources-line"]},
    burnCorridors:{file:"mandideep_swmm_burn_corridors_wgs84.geojson",ids:["swmm-burn-corridors-fill","swmm-burn-corridors-line"]},
    surveyLines:{file:"mandideep_swmm_survey_lines_wgs84.geojson",ids:["swmm-survey-lines"]}
  };
  const loaded=new Set();
  let started=false;
  function add(key,data){
    const layer=layers[key];
    if(!map.getSource("swmm-"+key))map.addSource("swmm-"+key,{type:"geojson",data});
    if(key==="nodes")map.addLayer({id:"swmm-nodes",type:"circle",source:"swmm-nodes",minzoom:10,paint:{"circle-color":["match",["get","node_type"],"Outfall","#f97316","#2563eb"],"circle-radius":["interpolate",["linear"],["zoom"],10,3,14,5,17,7],"circle-stroke-color":"#ffffff","circle-stroke-width":1.5,"circle-opacity":.95}});
    if(key==="conduits"){map.addLayer({id:"swmm-conduits-casing",type:"line",source:"swmm-conduits",minzoom:10,paint:{"line-color":"#083344","line-width":["interpolate",["linear"],["zoom"],10,2.2,14,4.5,17,7],"line-opacity":.72}});map.addLayer({id:"swmm-conduits",type:"line",source:"swmm-conduits",minzoom:10,paint:{"line-color":"#06b6d4","line-width":["interpolate",["linear"],["zoom"],10,1,14,2.4,17,4],"line-opacity":.95}})}
    if(key==="catchments"){map.addLayer({id:"swmm-catchments-fill",type:"fill",source:"swmm-catchments",paint:{"fill-color":"#84cc16","fill-opacity":.12}});map.addLayer({id:"swmm-catchments-line",type:"line",source:"swmm-catchments",paint:{"line-color":"#65a30d","line-width":1,"line-opacity":.65}})}
    if(key==="widthSources"){map.addLayer({id:"swmm-width-sources-fill",type:"fill",source:"swmm-widthSources",paint:{"fill-color":"#f59e0b","fill-opacity":.18}});map.addLayer({id:"swmm-width-sources-line",type:"line",source:"swmm-widthSources",paint:{"line-color":"#b45309","line-width":1.2,"line-opacity":.8}})}
    if(key==="burnCorridors"){map.addLayer({id:"swmm-burn-corridors-fill",type:"fill",source:"swmm-burnCorridors",paint:{"fill-color":"#a855f7","fill-opacity":.12}});map.addLayer({id:"swmm-burn-corridors-line",type:"line",source:"swmm-burnCorridors",paint:{"line-color":"#7e22ce","line-width":.7,"line-opacity":.55}})}
    if(key==="surveyLines")map.addLayer({id:"swmm-survey-lines",type:"line",source:"swmm-surveyLines",paint:{"line-color":"#facc15","line-width":["interpolate",["linear"],["zoom"],10,1,15,2.5],"line-dasharray":[2,1],"line-opacity":.85}});
    loaded.add(key);
  }
  function visible(key,on){(layers[key]?.ids||[]).forEach(id=>{if(map.getLayer(id))map.setLayoutProperty(id,"visibility",on?"visible":"none")})}
  async function load(key){if(loaded.has(key))return;const response=await fetch(DATA+layers[key].file,{cache:"no-store"});if(!response.ok)throw Error("SWMM "+key+" data returned "+response.status);const data=await response.json();if(data.type!=="FeatureCollection")throw Error("SWMM "+key+" is not valid GeoJSON");add(key,data)}
  async function setLayer(key,on){try{if(on)await load(key);visible(key,on)}catch(error){setStatus("SWMM layer unavailable: "+error.message,false);const control=document.querySelector(`[data-swmm-layer="${key}"]`);if(control)control.checked=false}}
  function start(){
    if(started)return;
    started=true;
    if(location.protocol==="file:"){
      document.querySelectorAll("[data-swmm-layer]").forEach(control=>control.checked=false);
      setStatus("Open with Start Mandideep Map.cmd to load local data layers",false);
      return;
    }
    document.querySelectorAll("[data-swmm-layer]").forEach(control=>control.addEventListener("change",()=>setLayer(control.dataset.swmmLayer,control.checked)));
    ["nodes","conduits"].forEach(key=>setLayer(key,true));
  }
  map.on("load",start);map.on("style.load",start);setTimeout(start,1200);
})();
