const n=({licenseOnly:i,licenseFeature:r})=>i?!r||!window.strapi.features.isEnabled(r)?"neutral300":window.strapi.isTrial?"primary600":null:null;export{n as g};
