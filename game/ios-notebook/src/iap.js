// In-App Purchase bridge (RevenueCat), one-time "Pro" unlock. Only exists inside the iPhone app: the website never loads this file.
import {Purchases} from '@revenuecat/purchases-capacitor';
var ready=null;
window.SA_IAP={
  init:function(){
    var key=window.SA_RC_KEY;
    if(!key||/PASTE/.test(key))return Promise.reject({code:"not_configured"});
    if(!ready)ready=Purchases.configure({apiKey:key});
    return Promise.resolve(ready);
  },
  info:function(){return Purchases.getCustomerInfo().then(function(r){return r.customerInfo||r})},
  packages:function(){return Purchases.getOfferings().then(function(o){return(o&&o.current&&o.current.availablePackages)||[]})},
  buy:function(pkg){return Purchases.purchasePackage({aPackage:pkg})},
  restore:function(){return Purchases.restorePurchases()}
};
