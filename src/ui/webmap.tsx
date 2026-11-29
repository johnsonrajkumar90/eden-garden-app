/*
 * A Google map inside the app, drawn by the Maps JavaScript API with the website's Maps key (Admin → Settings) — no
 * separate Android key needed. Pins with labels; tapping a pin's label opens directions in Google Maps.
 * Without a key it falls back to OpenStreetMap (Leaflet), so a map always shows.
 */
import React, { useMemo } from 'react';
import { Linking, View } from 'react-native';
import { WebView } from 'react-native-webview';
import { Api } from '../core/api';
import { obj, str } from '../core/json';

export type MapPin = { lat: number; lng: number; label: string; color?: string };

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c] as string));

function html(pins: MapPin[], key: string | null): string {
  const data = JSON.stringify(pins.map((p) => ({ lat: p.lat, lng: p.lng, label: p.label, color: p.color || '#D93338' })));
  const head = `<meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1"><style>html,body,#m{margin:0;height:100%;font-family:sans-serif}</style>`;
  if (key) {
    return `<!doctype html><html><head>${head}</head><body><div id="m"></div><script>
var P=${data};
function go(p){window.ReactNativeWebView.postMessage('https://www.google.com/maps/dir/?api=1&destination='+p.lat+','+p.lng);}
function init(){var m=new google.maps.Map(document.getElementById('m'),{zoom:12,center:P[0]||{lat:11,lng:77},mapTypeControl:false,streetViewControl:false,fullscreenControl:false,gestureHandling:'greedy'});
var b=new google.maps.LatLngBounds(),iw=new google.maps.InfoWindow();
P.forEach(function(p){var mk=new google.maps.Marker({position:p,map:m,title:p.label,icon:{path:google.maps.SymbolPath.CIRCLE,scale:9,fillColor:p.color,fillOpacity:1,strokeColor:'#fff',strokeWeight:3}});
b.extend(p);mk.addListener('click',function(){var d=document.createElement('div');d.innerHTML='<b>'+p.label.replace(/</g,'&lt;')+'</b><br><a href="#" style="color:#D93338;font-weight:700">Directions ›</a>';d.querySelector('a').onclick=function(e){e.preventDefault();go(p);};iw.setContent(d);iw.open(m,mk);});});
if(P.length>1)m.fitBounds(b,40);}
</script><script async src="https://maps.googleapis.com/maps/api/js?key=${esc(key)}&callback=init"></script></body></html>`;
  }
  return `<!doctype html><html><head>${head}<link rel="stylesheet" href="https://unpkg.com/leaflet@1.9.4/dist/leaflet.css"></head><body><div id="m"></div>
<script src="https://unpkg.com/leaflet@1.9.4/dist/leaflet.js"></script><script>
var P=${data};var m=L.map('m',{zoomControl:true}).setView(P[0]?[P[0].lat,P[0].lng]:[11,77],12);
L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:19,attribution:'© OpenStreetMap'}).addTo(m);
var g=[];P.forEach(function(p){var c=L.circleMarker([p.lat,p.lng],{radius:9,color:'#fff',weight:3,fillColor:p.color,fillOpacity:1}).addTo(m);
c.bindPopup('<b>'+p.label.replace(/</g,'&lt;')+'</b><br><a href="#" onclick="window.ReactNativeWebView.postMessage(\\'https://www.google.com/maps/dir/?api=1&destination='+p.lat+','+p.lng+'\\');return false" style="color:#D93338;font-weight:700">Directions ›</a>');g.push([p.lat,p.lng]);});
if(g.length>1)m.fitBounds(g,{padding:[30,30]});
</script></body></html>`;
}

export function WebMap({ pins, height = 360 }: { pins: MapPin[]; height?: number }) {
  const key = str(obj(Api.session?.raw, 'features'), 'maps_key');
  const src = useMemo(() => html(pins, key), [JSON.stringify(pins), key]);
  return (
    <View style={{ height, overflow: 'hidden', borderRadius: 24 }}>
      <WebView originWhitelist={['*']} source={{ html: src, baseUrl: Api.base + '/' }} javaScriptEnabled domStorageEnabled
        onMessage={(e) => { const u = e.nativeEvent.data; if (/^https:\/\/www\.google\.com\/maps\//.test(u)) Linking.openURL(u).catch(() => {}); }}
        setSupportMultipleWindows={false} style={{ flex: 1, backgroundColor: '#EEE' }} />
    </View>
  );
}
