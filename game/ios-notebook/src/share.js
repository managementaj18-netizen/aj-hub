// Native iPhone share sheet (the web share API cannot share files inside the iPhone app shell).
import {Share} from '@capacitor/share';
import {Filesystem,Directory} from '@capacitor/filesystem';
window.SA_NATIVE_SHARE={
  // blob: Blob (PDF, image, text file), name: file name. Writes it to the app cache and opens the iOS share sheet.
  file:function(blob,name){
    return new Promise(function(res,rej){var r=new FileReader();r.onload=function(){res(String(r.result).split(',')[1])};r.onerror=rej;r.readAsDataURL(blob)})
      .then(function(b64){return Filesystem.writeFile({path:name,data:b64,directory:Directory.Cache})})
      .then(function(f){return Share.share({title:name,files:[f.uri]})});
  },
  text:function(txt){return Share.share({text:txt})}
};
