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
