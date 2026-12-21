/*
 * A Google map inside the app, drawn by the Maps JavaScript API with the website's Maps key (Admin → Settings) — no
 * separate Android key needed. Pins with labels; tapping a pin's label opens directions in Google Maps.
 * Google Maps only: without a key (or if Google refuses it) the card offers to open the place in the Google Maps app.
 */
import React, { useMemo, useState } from 'react';
import { Linking, Pressable, View } from 'react-native';
import { Brand } from '../theme';
import { Icon, Txt } from './kit';
import { WebView } from 'react-native-webview';
import { Api } from '../core/api';
import { obj, str } from '../core/json';

export type MapPin = { lat: number; lng: number; label: string; color?: string; n?: string; big?: boolean };

const esc = (s: string) => s.replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c] as string));

export function mapHtml(pins: MapPin[], key: string, route: boolean): string {
  const data = JSON.stringify(pins.map((p) => ({ lat: p.lat, lng: p.lng, label: p.label, color: p.color || '#D93338', n: p.n || '', big: !!p.big })));
  const R = route ? 1 : 0;
  const head = `<meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1"><style>html,body,#m{margin:0;height:100%;font-family:sans-serif}.n{background:none;border:0;box-shadow:none;color:#fff;font-weight:700;font-size:12px}.n:before{display:none}</style>`;
  {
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
  return '';
}

/** Google's own embedded map (needs no Maps key, so it still shows when the key is refused or its daily limit is used up). */
export function embedHtml(pins: MapPin[], route: boolean, zoom = 14): string {
  const p = pins[0];
  const url = route && pins.length > 1
    ? `https://maps.google.com/maps?saddr=${pins[0].lat},${pins[0].lng}&daddr=${pins.slice(1).map((x) => x.lat + ',' + x.lng).join('+to:')}&hl=en&output=embed`
    : `https://maps.google.com/maps?q=${p.lat},${p.lng}&z=${zoom}&hl=en&output=embed`;
  return `<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1,maximum-scale=1"><style>html,body{margin:0;height:100%;background:#eef2f7}iframe{border:0;width:100%;height:100%;display:block}</style></head>`
    + `<body><iframe src="${esc(url)}" referrerpolicy="no-referrer-when-downgrade" allowfullscreen></iframe></body></html>`;
}

export function WebMap({ pins, height = 360, route = false, radius = 24, embed = false, noLinks = false }: { pins: MapPin[]; height?: number; route?: boolean; radius?: number; embed?: boolean; noLinks?: boolean }) {
  const [failed, setFailed] = useState(false);   // the Google key was refused (or Google didn't load)
  const key = str(obj(Api.session?.raw, 'features'), 'maps_key');
  const useEmbed = !!pins.length && (embed || !key || failed);
  const src = useMemo(() => (!pins.length ? '' : useEmbed ? embedHtml(pins, route) : mapHtml(pins, key || '', route)), [JSON.stringify(pins), key, route, useEmbed]);
  if (!pins.length) {
    // no in-app map: a tidy card that opens Google Maps (directions to the first pin, or all pins as a route)
    const p = pins[0];
    const url = !p ? 'https://www.google.com/maps' : route && pins.length > 1
      ? `https://www.google.com/maps/dir/${pins.map((x) => x.lat + ',' + x.lng).join('/')}`
      : `https://www.google.com/maps/search/?api=1&query=${p.lat},${p.lng}`;
    return (
      <Pressable onPress={() => Linking.openURL(url).catch(() => {})} accessibilityRole="link" accessibilityLabel="Open in Google Maps"
        style={{ height: Math.min(height, 150), borderRadius: radius, overflow: 'hidden', backgroundColor: '#EAF2FF', borderWidth: 1, borderColor: '#D6E4FA', alignItems: 'center', justifyContent: 'center', padding: 16 }}>
        <View style={{ width: 48, height: 48, borderRadius: 24, backgroundColor: '#FFFFFF', alignItems: 'center', justifyContent: 'center', elevation: 3, shadowColor: '#1E2A44', shadowOpacity: 0.12, shadowRadius: 8, shadowOffset: { width: 0, height: 3 } }}>
          <Icon name="map" size={26} color="#0B6BD6" />
        </View>
        <Txt k="titleSmall" bold color="#0B6BD6" style={{ marginTop: 8 }}>Open in Google Maps</Txt>
        {p ? <Txt k="bodySmall" color={Brand.Muted} numberOfLines={1}>{pins.length > 1 ? `${pins.length} places` : p.label}</Txt> : null}
      </Pressable>
    );
  }
  return (
    <View style={{ height, overflow: 'hidden', borderRadius: radius }}>
      <WebView key={useEmbed ? 'embed' : 'js'} originWhitelist={['*']} source={{ html: src, baseUrl: Api.base + '/' }} javaScriptEnabled domStorageEnabled
        onShouldStartLoadWithRequest={(r) => { if (noLinks && r.isTopFrame !== false && /^https?:/.test(r.url) && !r.url.startsWith(Api.base)) return false;   // a link out of the map: blocked
          if (useEmbed && r.isTopFrame && /^https?:\/\/(www\.|maps\.)?google\./.test(r.url) && !/output=embed/.test(r.url)) { Linking.openURL(r.url).catch(() => {}); return false; } return true; }}
        onMessage={(e) => { const u = e.nativeEvent.data; if (u === 'maps-failed') { setFailed(true); return; } if (!noLinks && /^https:\/\/www\.google\.com\/maps\//.test(u)) Linking.openURL(u).catch(() => {}); }}
        setSupportMultipleWindows={false} style={{ flex: 1, backgroundColor: '#EEE' }} />
    </View>
  );
}
