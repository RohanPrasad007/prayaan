import type { StopAddress } from '../models/shipment';
import type { LocationPoint } from '../models/trip';
import { validCoordinates } from './tripNavigation';

// JSON in inline scripts must not allow a label to close the script element.
export const scriptJson = (value: unknown) =>
  JSON.stringify(value)
    .replace(/</g, '\\u003c')
    .replace(/>/g, '\\u003e')
    .replace(/&/g, '\\u0026');
export function roadMapHtml(
  origin: StopAddress,
  destination: StopAddress,
  geometry: [number, number][][],
  fix?: LocationPoint,
  labels: { failure: string; lastFix: string; language: 'hi' | 'en' | 'kn' } = {
    failure: 'Map or tiles unavailable. Retry when online.',
    lastFix: 'Last GPS fix:',
    language: 'en',
  },
) {
  const pins = [origin, destination].filter((p) =>
    validCoordinates(p.latitude, p.longitude),
  );
  const actualFix =
    fix &&
    !fix.isSimulated &&
    validCoordinates(fix.latitude, fix.longitude) &&
    Number.isFinite(Date.parse(fix.capturedAt))
      ? fix
      : null;
  const controls = {
    en: { zoomIn: 'Zoom in', zoomOut: 'Zoom out' },
    hi: { zoomIn: 'ज़ूम इन करें', zoomOut: 'ज़ूम आउट करें' },
    kn: { zoomIn: 'ಜೂಮ್ ಇನ್ ಮಾಡಿ', zoomOut: 'ಜೂಮ್ ಔಟ್ ಮಾಡಿ' },
  }[labels.language];
  return `<!doctype html><html lang="${labels.language === 'kn' ? 'kn' : labels.language === 'hi' ? 'hi' : 'en'}"><head><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css"><style>html,body,#map{height:100%;margin:0}#failure{position:absolute;top:0;background:white;z-index:1000}</style></head><body><div id="map"></div><div id="failure"></div><script>
  var copy=${scriptJson({ ...labels, ...controls })};
  function fail(){document.getElementById('failure').textContent=copy.failure;if(window.ReactNativeWebView)window.ReactNativeWebView.postMessage('map-error');}
  window.onerror=fail;
  </script><script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js" onerror="fail()"></script><script>
  try {
  var pins=${scriptJson(pins)}, lines=${scriptJson(geometry)}, fix=${scriptJson(actualFix)};
  var map=L.map('map',{preferCanvas:true});var bounds=[];
  [['.leaflet-control-zoom-in',copy.zoomIn],['.leaflet-control-zoom-out',copy.zoomOut]].forEach(function(pair){var el=map.getContainer().querySelector(pair[0]);if(el){el.setAttribute('title',pair[1]);el.setAttribute('aria-label',pair[1]);}});
  L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:19,attribution:'© OpenStreetMap contributors'}).on('tileerror',fail).addTo(map);
  pins.forEach(function(p){var c=[p.latitude,p.longitude];bounds.push(c);var label=document.createElement('span');label.textContent=[p.name,p.addressLine,p.city].filter(Boolean).join(', ');L.marker(c).addTo(map).bindPopup(label);});
  lines.forEach(function(line){var points=line.map(function(p){return [p[1],p[0]];});L.polyline(points,{color:'#165B33',weight:4}).addTo(map);bounds=bounds.concat(points);});
  if(fix){var c=[fix.latitude,fix.longitude];bounds.push(c);var label=document.createElement('span');label.textContent=copy.lastFix+' '+fix.capturedAt+(Number.isFinite(fix.accuracyMeters)?' ±'+fix.accuracyMeters+'m':'');L.circleMarker(c,{radius:7,color:'#165B33'}).addTo(map).bindPopup(label);if(Number.isFinite(fix.accuracyMeters)&&fix.accuracyMeters>=0)L.circle(c,{radius:fix.accuracyMeters,fillOpacity:0.1}).addTo(map);}
  if(bounds.length)map.fitBounds(bounds,{padding:[25,25],maxZoom:16});else fail();
  }catch(e){fail();}
  </script></body></html>`;
}
