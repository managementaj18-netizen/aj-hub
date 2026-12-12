// Map bridge (Leaflet, bundled into www/map.js). Tiles come from SF_TILES (default: OpenStreetMap).
import L from 'leaflet';
function el(tag,txt,cls){var e=document.createElement(tag);if(txt!=null)e.textContent=txt;if(cls)e.className=cls;return e}
function popup(p){var d=el('div');d.appendChild(el('b',(p.species||'Fish')+(p.len?' · '+p.len+' cm':'')));if(p.sub)d.appendChild(el('div',p.sub));return d}
window.SF_MAP={create:function(node,onMove){
  var tiles=window.SF_TILES||'https://tile.openstreetmap.org/{z}/{x}/{y}.png';
  var map=L.map(node,{zoomControl:true}).setView([-27,134],4);map.attributionControl.setPrefix(false);
  L.tileLayer(tiles,{maxZoom:18,attribution:'© OpenStreetMap contributors'}).addTo(map);
  var mine=L.layerGroup().addTo(map),comm=L.layerGroup().addTo(map),me=null,t=null;
  map.on('moveend',function(){clearTimeout(t);t=setTimeout(function(){var b=map.getBounds();onMove({s:b.getSouth(),w:b.getWest(),n:b.getNorth(),e:b.getEast(),z:map.getZoom()})},350)});
  function pins(layer,arr,col){layer.clearLayers();arr.forEach(function(p){L.circleMarker([p.lat,p.lon],{radius:9,color:'#fff',weight:2,fillColor:col,fillOpacity:.95}).bindPopup(popup(p)).addTo(layer)})}
  return{invalidate:function(){map.invalidateSize()},view:function(la,lo,z){map.setView([la,lo],z)},
    setMine:function(a){pins(mine,a,'#2ee6c5')},setComm:function(a){pins(comm,a,'#ff9f43')},
    setMe:function(la,lo){if(me)me.remove();me=L.circleMarker([la,lo],{radius:8,color:'#fff',weight:3,fillColor:'#2d7ff9',fillOpacity:1}).addTo(map)},
    box:function(){var b=map.getBounds();return{s:b.getSouth(),w:b.getWest(),n:b.getNorth(),e:b.getEast()}}}}};
