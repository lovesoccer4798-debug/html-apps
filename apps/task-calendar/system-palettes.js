'use strict';

// Each row defines canvas, panel, text, action and divider, in day/night pairs.
const SystemPalettes = (() => {
  const colors = s => s.split(' ').map(hex => '#'+hex);
  const rows = [
    ['liquid','Apple Liquid Glass','水色と珊瑚の光','e0efff f8fcff 102648 005aca adcae8','081630 16294b f2f8ff 85d1ff 405d80'],
    ['material','Google Material 3','藤色のトーン','f6f0ff fffbff 211b2d 6750a4 d8cee6','17131f 2b2537 ece5f7 d0bcff 50475e'],
    ['four-color','Google Four Colors','青・赤・黄・緑のリズム','eff5ff ffffff 142849 1558bd bccde6','0c1730 172947 f5f8ff 91c5ff 40577a'],
    ['spotify','Spotify Dark Gradient','緑の余韻','eaf6ef ffffff 102319 006d39 c0dccc','101010 202020 ffffff 1ed760 393939'],
    ['fluent','Microsoft Fluent 2','青磁のマイカ','e6eff8 f8fbff 182536 005ca4 c4d2df','151e2b 243244 f4f8fc 75c9ff 425367'],
    ['spectrum','Adobe Spectrum','ニュートラルグレー','e9e9e9 fafafa 222222 095aba cecece','1d1d1d 323232 f3f3f3 7bbaff 525252'],
    ['geist','Vercel Geist','白黒の方眼','fafafa ffffff 171717 171717 e1e1e1','000000 101010 ededed fafafa 303030'],
    ['atlassian','Atlassian','澄んだブルー','f1f5fc ffffff 172b4d 0c56c7 cdd9eb','101724 1d293d e0eaff 85b8ff 354867'],
    ['carbon','IBM Carbon','青いラインと鉄灰','f4f4f4 ffffff 161616 0043ce c6c6c6','161616 262626 f4f4f4 78a9ff 525252'],
    ['polaris-ui','Shopify Polaris','ミントと柔らかな影','f1f3f2 ffffff 202b26 00634c d5ddd9','101b18 1d2b26 f0f8f4 67dfb3 394c44'],
    ['primer','GitHub Primer','薄墨とコーラル','f6f8fa ffffff 1f2328 0969da d1d9e0','0d1117 151b23 f0f6fc 58a6ff 3d444d'],
  ];
  const palettes=rows.map(([id,name,sub,light,dark])=>{
    const day=colors(light), night=colors(dark);
    return {id,name,sub,system:true,day,dusk:night,bg:day[0],surface:day[1],accent:day[3],line:day[4]};
  });
  const keys=['bg','paper','ink','accent','line'];
  function paint(node,p) {
    if (p?.system) node.dataset.system=p.id;
    else delete node.dataset.system;
    for (const [mode,values] of [['day',p?.day],['night',p?.dusk]]) {
      keys.forEach((key,i)=>{
        const prop='--ds-'+mode+'-'+key;
        if (p?.system) node.style.setProperty(prop,values[i]);
        else node.style.removeProperty(prop);
      });
    }
  }
  function preview(sw,p) {
    sw.classList.add('ds-pair');
    sw.setAttribute('aria-hidden','true');
    for (const mode of ['light','dark']) {
      const half=document.createElement('span');
      half.dataset.appearance=mode;
      paint(half,p);
      half.append(document.createElement('i'));
      sw.append(half);
    }
  }
  return {palettes,paint,preview};
})();
