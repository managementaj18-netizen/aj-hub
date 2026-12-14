// In-App Purchase bridge (RevenueCat). Only exists inside the iPhone app: the website never loads this file.
import {Purchases} from '@revenuecat/purchases-capacitor';
var ready=false;
window.SA_IAP={
  // sign in to RevenueCat with the Scan user id (the server uses the same id to read the subscription)
  init:function(uid){
    var key=window.SA_RC_KEY;
    if(!key||/PASTE/.test(key))return Promise.reject({code:"not_configured"});
    var p=ready?Promise.resolve():Purchases.configure({apiKey:key,appUserID:uid}).then(function(){ready=true});
    return p.then(function(){return Purchases.logIn({appUserID:uid})});
  },
  packages:function(){return Purchases.getOfferings().then(function(o){return(o&&o.current&&o.current.availablePackages)||[]})},
  buy:function(pkg){return Purchases.purchasePackage({aPackage:pkg})},
  restore:function(){return Purchases.restorePurchases()}
};

// Native iPhone share sheet (the web share API does not work for files inside the iPhone app shell).
import {Share} from '@capacitor/share';
import {Filesystem,Directory} from '@capacitor/filesystem';
window.SA_NATIVE_SHARE={
  // blob: Blob (e.g. the PDF), name: file name. Writes the file to the app cache and opens the iOS share sheet.
  file:function(blob,name){
    return new Promise(function(res,rej){var r=new FileReader();r.onload=function(){res(String(r.result).split(',')[1])};r.onerror=rej;r.readAsDataURL(blob)})
      .then(function(b64){return Filesystem.writeFile({path:name,data:b64,directory:Directory.Cache})})
      .then(function(f){return Share.share({title:name,files:[f.uri]})});
  },
  text:function(txt){return Share.share({text:txt})}
};

// Files sent to the app from other apps (iPhone Share sheet -> "S&A Doc Scan"): PDF or photo opens in the scanner.
import {App} from '@capacitor/app';
function deliver(f){if(window.SA_ON_FILE)window.SA_ON_FILE(f);else(window.SA_PENDING=window.SA_PENDING||[]).push(f)}
function openIncoming(url){
  if(!url||!/^file:/i.test(url))return;
  var name=decodeURIComponent(url.split('/').pop().split('?')[0])||'file';
  var ext=(name.split('.').pop()||'').toLowerCase();
  var mime={pdf:'application/pdf',png:'image/png',jpg:'image/jpeg',jpeg:'image/jpeg',heic:'image/heic',gif:'image/gif',webp:'image/webp'}[ext]||'application/octet-stream';
  Filesystem.readFile({path:url}).then(function(r){
    var bin=atob(r.data),u=new Uint8Array(bin.length);for(var i=0;i<bin.length;i++)u[i]=bin.charCodeAt(i);
    deliver(new File([u],name,{type:mime}));
  }).catch(function(e){window.SA_INCOMING_ERR=String(e&&e.message||e)});
}
App.addListener('appUrlOpen',function(e){openIncoming(e&&e.url)});
App.getLaunchUrl().then(function(r){if(r&&r.url)openIncoming(r.url)}).catch(function(){});
