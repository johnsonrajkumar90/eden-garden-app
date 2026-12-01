/*
 * A Google map inside the app, drawn by the Maps JavaScript API with the website's Maps key (Admin → Settings) — no
 * separate Android key needed. Pins with labels; tapping a pin's label opens directions in Google Maps.
 * Without a key it falls back to OpenStreetMap (Leaflet), so a map always shows.
 */
import React, { useMemo, useState } from 'react';
import { Linking, View } from 'react-native';
import { WebView } from 'react-native-webview';
import { Api } from '../core/api';
import { obj, str } from '../core/json';

export type MapPin = { lat: number; lng: number; label: string; color?: string; n?: string; big?: boolean };

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c] as string));

export function mapHtml(pins: MapPin[], key: string | null, route: boolean): string {
  const data = JSON.stringify(pins.map((p) => ({ lat: p.lat, lng: p.lng, label: p.label, color: p.color || '#D93338', n: p.n || '', big: !!p.big })));
  const R = route ? 1 : 0;
  const head = `<meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1"><style>html,body,#m{margin:0;height:100%;font-family:sans-serif}.n{background:none;border:0;box-shadow:none;color:#fff;font-weight:700;font-size:12px}.n:before{display:none}</style>`;
  if (key) {
    return `<!doctype html><html><head>${head}</head><body><div id="m"></div><script>
var P=${data};
function fail(){try{window.ReactNativeWebView.postMessage('maps-failed');}catch(e){}}
window.gm_authFailure=fail;setTimeout(function(){if(!window.google||!window.google.maps)fail();},9000);
function go(p){window.ReactNativeWebView.postMessage('https://www.google.com/maps/dir/?api=1&destination='+p.lat+','+p.lng);}
function init(){var m=new google.maps.Map(document.getElementById('m'),{zoom:12,center:P[0]||{lat:11,lng:77},mapTypeControl:false,streetViewControl:false,fullscreenControl:false,gestureHandling:'greedy'});
var b=new google.maps.LatLngBounds(),iw=new google.maps.InfoWindow();
if(${R}){var line=P.filter(function(p){return p.n;}).map(function(p){return {lat:p.lat,lng:p.lng};});if(line.length>1)new google.maps.Polyline({path:line,map:m,strokeOpacity:0,icons:[{icon:{path:'M 0,-1 0,1',strokeOpacity:1,strokeColor:'#D93338',scale:3},offset:'0',repeat:'14px'}]});}
P.forEach(function(p){var mk=new google.maps.Marker({position:p,map:m,title:p.label,zIndex:p.big?1:2,label:p.n?{text:p.n,color:'#fff',fontWeight:'700',fontSize:'12px'}:(p.big?{text:'★',color:'#fff',fontSize:'14px'}:null),icon:{path:google.maps.SymbolPath.CIRCLE,scale:p.big?15:(p.n?12:9),fillColor:p.color,fillOpacity:1,strokeColor:'#fff',strokeWeight:3}});
b.extend(p);mk.addListener('click',function(){var d=document.createElement('div');d.innerHTML='<b>'+p.label.replace(/</g,'&lt;')+'</b><br><a href="#" style="color:#D93338;font-weight:700">Directions ›</a>';d.querySelector('a').onclick=function(e){e.preventDefault();go(p);};iw.setContent(d);iw.open(m,mk);});});
if(P.length>1)m.fitBounds(b,40);}
</script><script async onerror="fail()" src="https://maps.googleapis.com/maps/api/js?key=${esc(key)}&callback=init"></script></body></html>`;
  }
  return `<!doctype html><html><head>${head}<link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css"></head><body><div id="m"></div>
<script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script><script>
var P=${data};var m=L.map('m',{zoomControl:true}).setView(P[0]?[P[0].lat,P[0].lng]:[11,77],12);
L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:19,attribution:'© OpenStreetMap'}).addTo(m);
if(${R}){var ln=P.filter(function(p){return p.n;}).map(function(p){return [p.lat,p.lng];});if(ln.length>1)L.polyline(ln,{color:'#D93338',weight:3,dashArray:'6 8'}).addTo(m);}
var g=[];P.forEach(function(p){var c=L.circleMarker([p.lat,p.lng],{radius:p.big?14:(p.n?12:9),color:'#fff',weight:3,fillColor:p.color,fillOpacity:1}).addTo(m);if(p.n||p.big)c.bindTooltip(p.n||'★',{permanent:true,direction:'center',className:'n'});
c.bindPopup('<b>'+p.label.replace(/</g,'&lt;')+'</b><br><a href="#" onclick="window.ReactNativeWebView.postMessage(\\'https://www.google.com/maps/dir/?api=1&destination='+p.lat+','+p.lng+'\\');return false" style="color:#D93338;font-weight:700">Directions ›</a>');g.push([p.lat,p.lng]);});
if(g.length>1)m.fitBounds(g,{padding:[30,30]});
</script></body></html>`;
}

export function WebMap({ pins, height = 360, route = false, radius = 24 }: { pins: MapPin[]; height?: number; route?: boolean; radius?: number }) {
  const [failed, setFailed] = useState(false);   // the Google key was refused (or Google didn't load): show OpenStreetMap instead
  const key = failed ? null : str(obj(Api.session?.raw, 'features'), 'maps_key');
  const src = useMemo(() => mapHtml(pins, key, route), [JSON.stringify(pins), key, route]);
  return (
    <View style={{ height, overflow: 'hidden', borderRadius: radius }}>
      <WebView originWhitelist={['*']} source={{ html: src, baseUrl: Api.base + '/' }} javaScriptEnabled domStorageEnabled
        key={key ? 'g' : 'osm'} onMessage={(e) => { const u = e.nativeEvent.data; if (u === 'maps-failed') { setFailed(true); return; } if (/^https:\/\/www\.google\.com\/maps\//.test(u)) Linking.openURL(u).catch(() => {}); }}
        setSupportMultipleWindows={false} style={{ flex: 1, backgroundColor: '#EEE' }} />
    </View>
  );
}
