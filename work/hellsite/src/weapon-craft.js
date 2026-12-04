// Local-space chasing, settings and sewn trims on the two playable figurines.
(() => {
  'use strict';
  const TAU = Math.PI * 2;
  const gilt = ['#ffdc89', '#b67432', '#754127'];
  const silver = ['#f3e8d6', '#9da3b7', '#62687c'];
  const aquamarine = ['#aaf6dc', '#3ab9ba', '#187085'];

  // Fixed ornaments are batched by alloy; only the wind-blown seams move.
  function casting() {
    const batches = new Map();
    return {
      mesh(points, faces, color) {
        if (!batches.has(color)) batches.set(color, {points: [], faces: []});
        const batch = batches.get(color), offset = batch.points.length;
        batch.points.push(...points);
        for (const face of faces) batch.faces.push(face.map(i => i + offset));
      },
      draw(d) {
        for (const [color, batch] of batches) d.mesh(batch.points, batch.faces, color);
      }
    };
  }
  // A closed, chisel-shaped strip follows the hand-drawn line of the casting.
  // Its two unequal bevels catch the key and rim lights independently.
  function chase(d, spine, widths, colors, height = .7) {
    const points = [], faces = [[], [], []];
    for (let i = 0; i < spine.length; i++) {
      const [x,y,z] = spine[i], w = widths[i];
      const a = spine[Math.max(0,i-1)], b = spine[Math.min(i+1,spine.length-1)];
      const dx=b[0]-a[0], dy=b[1]-a[1], length=Math.hypot(dx,dy)||1;
      const nx=-dy*w/length, ny=dx*w/length;
      points.push([x+nx,y+ny,z],[x+nx*.18,y+ny*.18,z+w*height],[x-nx,y-ny,z],[x,y,z-w*.45]);
      if (i) {
        const j=(i-1)*4;
        faces[0].push([j,j+4,j+5,j+1]); faces[1].push([j+1,j+5,j+6,j+2]);
        faces[2].push([j+2,j+6,j+7,j+3],[j+3,j+7,j+4,j]);
      }
    }
    faces[2].push([0,1,2,3], [points.length-1,points.length-2,points.length-3,points.length-4]);
    faces.forEach((f,i)=>d.mesh(points,f,colors[i]));
  }
  function mirror(path,side) { return path.map(([x,y,z])=>[x*side,y,z]); }
  function face(d, points, color) { d.mesh(points,[points.map((_,i)=>i)],color); }
  function gemBead(d,x,y,z,r,h,colors,sides=6) {
    const pts=[[x,y+h,z],[x,y-h,z]];
    for(let i=0;i<sides;i++) pts.push([x+Math.cos(i*TAU/sides)*r,y,z+Math.sin(i*TAU/sides)*r]);
    const faces=[[],[],[]];
    for(let i=0;i<sides;i++){const a=i+2,b=(i+1)%sides+2;faces[i%3].push([0,b,a]);faces[(i+1)%3].push([1,a,b]);}
    faces.forEach((f,i)=>d.mesh(pts,f,colors[i]));
  }
  function twist(d,y0,y1,r,turns,width,colors,phase=0) {
    const verts=[],faces=[[],[]],steps=Math.ceil(Math.abs(turns)*12);
    for(let i=0;i<=steps;i++){
      const u=i/steps,a=phase+u*TAU*turns,sy=Math.sin(a),cz=Math.cos(a),y=y0+(y1-y0)*u;
      verts.push([r*sy,y-width,r*cz],[(r+width*.75)*sy,y,(r+width*.75)*cz],[r*sy,y+width,r*cz]);
      if(i){const j=(i-1)*3;faces[0].push([j,j+3,j+4,j+1]);faces[1].push([j+1,j+4,j+5,j+2]);}
    }
    faces.forEach((f,i)=>d.mesh(verts,f,colors[i]));
  }
  function rim(d,cx,cy,r,z,outer,colors,n=12) {
    const p=[],front=[],edge=[];
    for(let i=0;i<n;i++){
      const a=TAU*i/n,dx=Math.cos(a),dy=Math.sin(a);
      p.push([cx+r*dx,cy+r*dy,z],[cx+(r+outer*.48)*dx,cy+(r+outer*.48)*dy,z+outer*.58],[cx+(r+outer)*dx,cy+(r+outer)*dy,z-outer*.16]);
    }
    for(let i=0;i<n;i++){const a=i*3,b=(i+1)%n*3;front.push([a,b,b+1,a+1]);edge.push([a+1,b+1,b+2,a+2]);}
    d.mesh(p,front,colors[0]);d.mesh(p,edge,colors[1]);
  }
  const steelRings = [[.797,.09,.044],[.891,.198,.068],[.93,.184,.070],[1.72,.143,.061],[1.763,.139,.058],[2,.001,.001]];
  function cuttingSurface(x,y) {
    let i=1;while(i<steelRings.length-1 && steelRings[i][0]<y)i++;
    const a=steelRings[i-1],b=steelRings[i],u=(y-a[0])/(b[0]-a[0]);
    const width=a[1]+(b[1]-a[1])*u,depth=a[2]+(b[2]-a[2])*u,f=Math.abs(x)/width;
    return depth*(f<=.84?1-.41*f/.84:.59*(1-(f-.84)/.16))+.003;
  }
  function swordCasting() {
    const d=casting();
    for(const s of [-1,1]) {
      // The distal ribs stop before the facial relief; the ricasso resumes below it.
      for(const [curve,widths] of [
        [[[.087,1.446],[.076,1.511],[.038,1.637],[.019,1.758],[.003,1.959]],[.001,.006,.006,.004,.0005]],
        [[[.118,.938],[.094,.968],[.035,1.007],[.015,1.039],[.040,1.074],[.085,1.111]],[.001,.005,.006,.005,.004,.001]]
      ]) {
        const p=curve.map(([x,y])=>[x*s,y,cuttingSurface(x,y)]);
        chase(d,p,widths,silver);
      }
      const guard=[[.074,.723,.062],[.13,.727,.064],[.206,.737,.064],[.277,.755,.064],[.321,.781,.065],
        [.343,.822,.059],[.373,.845,.046],[.414,.842,.045],[.440,.821,.043],[.443,.786,.041],
        [.427,.768,.041],[.409,.774,.048],[.410,.789,.050],[.421,.793,.050]];
      chase(d,mirror(guard,s),[.007,.013,.016,.022,.022,.024,.029,.026,.023,.021,.015,.009,.006,.002],gilt,1.05);
      chase(d,mirror([[.176,.729,.067],[.250,.733,.073],[.310,.753,.077],[.344,.790,.074],[.354,.810,.073]],s),
        [.001,.004,.005,.005,.001],['#6f3a33','#984d3c','#634032']);
      chase(d,mirror([[.291,.731,.062],[.339,.718,.063],[.373,.692,.062],[.378,.670,.058],[.367,.649,.055],[.358,.655,.056]],s),
        [.002,.01,.013,.011,.007,.001],gilt,.84);
      gemBead(d,.382*s,.833,.070,.012,.016,['#c64348','#ffa16f','#873241']);
    }
    rim(d,0,.745,.076,.077,.017,gilt,14);
    for(let i=0;i<6;i++){
      const a=Math.PI/6+i*TAU/6,c=Math.cos(a),s=Math.sin(a);
      chase(d,[[.100*c,.745+.1*s,.064],[.086*c,.745+.086*s,.082],[.072*c,.745+.072*s,.088]],
        [.003,.009,.003],gilt);
    }
    twist(d,.115,.595,.059,-4.1,.004,['#9e6a4f','#422f37'],.21);
    gemBead(d,0,.044,.058,.029,.039,['#ca3b47','#f5775c','#913345']);
    return d;
  }
  function wandCasting() {
    const d=casting();
    // The acorn carving underneath the setting continues into two wing-like prongs.
    for(const s of [-1,1]){
      const stem=[[.015,1.274,.066],[.050,1.321,.068],[.079,1.375,.064],[.131,1.429,.068],
        [.193,1.464,.070],[.226,1.492,.068],[.237,1.546,.066],[.239,1.600,.066],
        [.257,1.640,.066],[.275,1.665,.056],[.266,1.698,.056],[.236,1.738,.056],[.210,1.768,.043]];
      chase(d,mirror(stem,s),[.006,.013,.016,.014,.018,.022,.019,.017,.020,.019,.013,.010,.002],gilt,1.06);
      chase(d,mirror([[.211,1.515,.077],[.220,1.551,.084],[.223,1.608,.081],[.240,1.649,.078],[.254,1.664,.071]],
        s),[.001,.0035,.004,.004,.001],['#8ad7be','#378b8b','#79603e']);
      const wing=[[.146,1.441,.018],[.21,1.442,.006],[.247,1.466,-.001],[.275,1.504,-.008],
        [.276,1.542,-.012],[.262,1.566,-.012],[.255,1.551,-.004],[.258,1.526,.001]];
      chase(d,mirror(wing,s),[.002,.012,.017,.019,.015,.010,.006,.001],['#cf9949','#96612d','#64432e']);
      gemBead(d,.263*s,1.669,.076,.008,.015,['#a3e9cc','#54a8a5','#236f7b']);
      // Small kite facets on the lateral girdle, beyond the engraved expression.
      const side=mirror([[.201,1.607,.030],[.211,1.637,.020],[.204,1.702,.032],[.198,1.678,.043]],s);
      d.mesh(side,[[0,1,3]],s<0?'#6bdccb':'#3eb6ba');d.mesh(side,[[1,2,3]],s<0?'#b8f3d9':'#65d4cb');
    }
    // Retain the main crystal's broad table while setting hand-cut crown facets
    // into distinct planes above and below its facial zone.
    const crown=[
      [[-.135,1.825,.068],[-.040,1.943,.031],[-.060,1.862,.071]],
      [[-.060,1.862,.071],[-.040,1.943,.031],[.002,1.990,.004],[.002,1.841,.078]],
      [[.002,1.841,.078],[.002,1.990,.004],[.041,1.893,.054]],
      [[.041,1.893,.054],[.088,1.862,.058],[.125,1.828,.066],[.002,1.841,.078]]
    ];
    crown.forEach((p,i)=>face(d,p,['#c1f7d9','#8fe9d4','#54cabc','#39adad'][i]));
    chase(d,[[-.105,1.827,.079],[-.073,1.865,.075],[-.050,1.880,.065],[-.026,1.917,.047]],
      [.0008,.004,.003,.0007],aquamarine,.5);
    face(d,[[-.088,1.480,.083],[-.034,1.424,.063],[.002,1.355,.041],[.014,1.467,.083]],'#7edec7');
    face(d,[[.014,1.467,.083],[.002,1.355,.041],[.074,1.461,.081]],'#35b5b1');
    for(let i=0;i<5;i++){
      const a=TAU*i/5,spine=[];
      for(let j=0;j<=7;j++){
        const u=j/7,r=.046+.011*Math.sin(u*Math.PI),phase=a+.5*Math.sin(u*Math.PI);
        spine.push([Math.sin(phase)*r,.37+u*.53,Math.cos(phase)*r]);
      }
      chase(d,spine,[.001,.006,.007,.006,.006,.007,.006,.001],['#ac8061','#765345','#463641']);
    }
    twist(d,.314,.363,.049,1.6,.004,['#dfae65','#936a43']);
    twist(d,.890,.948,.056,1.8,.004,['#fac87b','#9d7547']);
    return d;
  }
  const sword=swordCasting(), wand=wandCasting();
  function sewnEdge(d,spine,widths,colors) {
    const hem=[], outer=[];
    for(let i=0;i<spine.length;i++){
      const p=spine[i],a=spine[Math.max(0,i-1)],b=spine[Math.min(i+1,spine.length-1)];
      const dx=b[0]-a[0],dy=b[1]-a[1],len=Math.hypot(dx,dy)||1,w=widths[i];
      const edge=k=>[p[0]-dy*w*k/len,p[1]+dx*w*k/len,p[2]+w*.57*(1-k)+.0038];
      hem.push(edge(.69));outer.push(edge(.93));
    }
    chase(d,hem,widths.map(w=>Math.max(.00085,w*.068)),colors,.48);
    // Small running stitches follow the return on the outer edge of the satin.
    const points=[], f=[];
    for(let i=1;i<hem.length-1;i++){
      const j=points.length;
      const outerStitch=outer[i].map((v,k)=>v+(outer[i+1][k]-v)*.16);
      points.push(hem[i],outerStitch,outerStitch.map((v,k)=>v+(outer[i+1][k]-outer[i][k])*.042),
        hem[i].map((v,k)=>v+(hem[i+1][k]-v)*.042));
      f.push([j,j+1,j+2,j+3]);
    }
    d.mesh(points,f,colors[0]);
  }
  function cloth(d,kind,opt) {
    const t=opt.time||0,action=Math.min(1,Math.max(0,opt.action||0));
    if(kind==='sword'){
      const w=Math.sin(t*4.2)*.026+action*.053,edge=['#f4a575','#d56b5f','#aa4048'];
      sewnEdge(d,[[-.112,.797,-.010],[-.166,.720,.009],[-.25,.655,.017],[-.37,.62,.024],[-.52,.58,-.02],[-.67,.455+w,-.026],[-.747,.353+w,-.035]],
        [.015,.031,.049,.056,.050,.034,.001],edge);
      sewnEdge(d,[[-.115,.797,-.006],[-.178,.735,.001],[-.248,.694,-.006],[-.37,.677,.024],[-.52,.711,-.009],[-.656,.65-w,-.027]],
        [.012,.027,.042,.047,.031,.001],['#e78a7a','#b4495d','#872b41']);
    }else{
      const w=Math.sin(t*4+.6)*.026-action*.03;
      sewnEdge(d,[[.065,1.263,-.004],[.106,1.242,.010],[.16,1.218,.014],[.247,1.226,.004],[.358,1.282,-.015],[.448,1.251+w,-.02],[.514,1.202+w,-.02]],
        [.012,.021,.032,.037,.030,.023,.001],['#abedde','#6eb6ad','#469596']);
      sewnEdge(d,[[.065,1.263,-.004],[.102,1.216,.006],[.16,1.165,.002],[.272,1.102,-.002],[.392,1.072-w,-.024],[.455,.978-w,-.034]],
        [.012,.021,.035,.032,.024,.001],['#afd7b1','#9bb587','#69968e']);
      const swing=Math.sin(t*3.7+.4)*.014+action*.028;
      const chain=[[.097,1.243,.029],[.107+swing*.25,1.181,.028],[.100+swing*.60,1.127,.031],[.084+swing,1.080,.026]];
      chase(d,chain,[.002,.004,.004,.002],gilt);
      gemBead(d,chain[2][0],1.127,.031,.010,.012,gilt);
      gemBead(d,chain[3][0],1.065,.028,.017,.032,aquamarine);
    }
  }
  window.HellWeaponCraft = {draw(d,kind,opt={}) {
    (kind==='sword'?sword:wand).draw(d);cloth(d,kind,opt);
  }};
})();
