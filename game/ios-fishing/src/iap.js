// In-App Purchase bridge (RevenueCat). Built into www/iap.js; only exists inside the iPhone app.
import {Purchases} from '@revenuecat/purchases-capacitor';
import cfg from '../iap-config.json';
var ready=null;
function init(){
  if(!cfg.revenueCatPublicKey||/PASTE/.test(cfg.revenueCatPublicKey))return Promise.reject({code:'not_configured'});
  if(!ready)ready=Purchases.configure({apiKey:cfg.revenueCatPublicKey});
  return ready;
}
function isPro(info){var e=info&&info.customerInfo?info.customerInfo:info;return !!(e&&e.entitlements&&e.entitlements.active&&e.entitlements.active[cfg.entitlement||'pro'])}
window.SF_IAP={
  status:function(){return init().then(function(){return Purchases.getCustomerInfo()}).then(isPro)},
  price:function(){return init().then(function(){return Purchases.getOfferings()}).then(function(o){var p=o&&o.current&&o.current.availablePackages;return p&&p[0]?p[0]:null})},
  buy:function(pkg){return init().then(function(){return Purchases.purchasePackage({aPackage:pkg})}).then(isPro)},
  restore:function(){return init().then(function(){return Purchases.restorePurchases()}).then(isPro)}
};
