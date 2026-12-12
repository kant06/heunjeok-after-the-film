/* Interactive still life. Positions in metres, colours in display space.
 * The light atlas holds three independent visibility passes (ambient, window,
 * flower) on the floor, the two versions of the tabletop and the rear wall. */
(() => {
  'use strict';
  const model = window.HeunjeokModel;
  const root = new URL(document.querySelector('meta[name="room-root"]').content, document.baseURI);
  // Start decoding off the main thread while the opening still is visible.
  const images = ['materials','light','portrait','reach','release'].map(name => {
    const im = new Image();
    im.decoding = 'async';
    im.src = new URL('assets/' + name + '.webp',root);
    return im;
  });
  const vertex = `
    attribute vec3 aP,aN;
    attribute float aM,aV;
    uniform vec3 eye,rightV,upV,forwardV;
    uniform vec2 lens;
    varying vec3 p,n;
    varying float material,grain;
    void main(){
      p=aP; n=aN; material=aM; grain=aV;
      vec3 q=p-eye;
      float z=dot(q,forwardV);
      gl_Position=vec4(dot(q,rightV)*lens.x,dot(q,upV)*lens.y,1.006*z-.083,z);
    }`;
  const fragment = `
    precision highp float;
    varying vec3 p,n;
    varying float material,grain;
    uniform vec3 eye;
    uniform float ending;
    uniform vec2 screen;
    uniform sampler2D surfaces,lightMap,portrait,profile;

    float sat(float x){return clamp(x,0.,1.);}
    float hash(vec2 p){
      vec3 a=fract(p.xyx*vec3(.1031,.1030,.0973));
      a+=dot(a,a.yzx+33.33);
      return fract((a.x+a.y)*a.z);
    }
    float falloff2(vec2 q,vec2 r){
      q/=r;
      return exp(-dot(q,q));
    }
    vec3 tex(vec2 uv,vec2 tile) {
      vec2 mirror=1.-abs(2.*fract(uv*.5)-1.);
      return texture2D(surfaces,tile*.5+.005+mirror*.49).rgb;
    }
    float fleck(vec2 uv) {return tex(uv,vec2(1,1)).g;}
    // Integrate a soft, deliberately unrecognisable trace in the empty chair.
    // Clipping it against the nearest surface makes it disappear behind objects.
    float wisp(vec3 ray,vec3 center,vec3 spread,float depth){
      vec3 from=(eye-center)/spread, v=ray/spread;
      float t=clamp(-dot(v,from)/dot(v,v),0.,depth);
      vec3 d=from+t*v;
      return exp(-dot(d,d))*smoothstep(0.,.32,t)*smoothstep(-.15,.08,depth-t);
    }
    vec3 figure(float m,vec3 N,vec3 V,float lambert,float warmth) {
      vec2 px=vec2(1024.+1000.*p.x,1518.-p.y/.000975);
      bool head=m<18.5||m>26.5;
      bool hand=abs(m-21.)<.4||abs(m-24.)<.4;
      bool arm=abs(m-20.)<.4||abs(m-23.)<.4;
      bool farArm=abs(m-23.)<.4;
      bool legs=abs(m-22.)<.4;
      bool neck=abs(m-26.)<.4;
      vec2 s=px;
      if(legs && p.z<-.02 && px.y>924.){
        s.x-=smoothstep(924.,1250.,px.y)*54.;
      }
      vec4 side=texture2D(profile,s/vec2(1024.,1536.));
      // Preserve flyaways and the gaps between curled fingers on both sides.
      if((hand||m>26.5) && side.a<(hand?.33:.45)) discard;
      if(m>26.5 && side.a<.72)discard;
      if(m>26.5 && px.y>260.+6.*sin(px.x*.3)+4.*sin(px.x*.74) && px.x>439.)discard;
      if(head && side.a<.22)discard;
      float front=step(0.,V.x+.1*N.x);
      float scale=head?.744:legs?.811:.837;
      float py=px.y*.813;
      if(head||neck)py=36.+(px.y-40.)*.761;
      float cx=mix(929.+p.z*scale*1000.,315.-p.z*scale*1000.,front);
      if(arm || abs(m-19.)<.5 && py>294.) cx=929.+p.z*731.;
      vec4 axial=texture2D(portrait,vec2(cx,py)/1254.);
      vec3 rgb=side.rgb;
      // Extend the knit through the sleeve seam from a nearby intact stitch.
      // Keep the true silhouette on hair, the wrist and finger gaps.
      if(arm && !farArm) {
        float u=px.x;
        float guide=mix(u<514.?u*.53+359.:645.-.72*(u-514.),u<370.?703.:744.,ending);
        float cutoff=mix(707.,524.,ending);
        float amount=smoothstep(cutoff-130.,cutoff,u);
        float ty=mix(px.y,guide,.29*amount);
        vec2 samplePx=vec2(u-max(u-cutoff,0.)*.52,ty);
        vec4 woven=texture2D(profile,samplePx/vec2(1024.,1536.));
        vec4 center=texture2D(profile,vec2(min(u,cutoff+10.),guide)/vec2(1024.,1536.));
        if(u>cutoff-300.)rgb=mix(center.rgb,woven.rgb,smoothstep(.27,.89,woven.a));
      }
      if(!head&&!hand&&!arm&&side.a<.5)rgb=mix(vec3(.112,.103,.099),axial.rgb,axial.a*.66);
      if(legs && px.y>900. && p.z<-.018)rgb*=.84;
      if(farArm){
        rgb=texture2D(portrait,vec2(908.+(px.x-300.)*.39,346.+(px.y-380.)*.62)/1254.).rgb*.76;
      }
      if(!hand&&!farArm){
        float fraction=smoothstep(.42,.89,abs(V.x)*.87+abs(N.x)*.13);
        if(arm)fraction*=.14;
        if(legs)fraction*=.84;
        if(neck)fraction*=.75;
        rgb=mix(rgb,axial.rgb,fraction*smoothstep(.16,.9,axial.a));
      }
      if(neck&&px.y<373.&&px.x<425.)rgb*=.83;
      if(hand&&m<21.5)rgb*=vec3(1.01,.978,.903);
      vec3 bounce=mix(vec3(.82,.87,.98),vec3(1.09,.97,.9),ending);
      rgb*=bounce*(.86+.18*lambert+.09*max(0.,N.y))*grain;
      float edge=pow(1.-abs(dot(N,V)),3.);
      rgb+=vec3(.79,.86,1.)*edge*.084*lambert;
      rgb+=vec3(1.,.64,.30)*warmth*(.052+rgb.r*.41+.09*edge);
      if(hand && m<21.5) rgb+=vec3(1.,.59,.225)*warmth*.078;
      return rgb;
    }
    void main(){
      float m=material;
      vec3 N=normalize(n);
      vec3 V=normalize(eye-p);
      if(dot(N,V)<0.) N=-N;
      float depth=length(eye-p);
      float edge=pow(1.-sat(dot(V,N)),3.2);
      vec3 L=normalize(vec3(3.11,1.86,.87)-p);
      float nl=sat(dot(N,L));
      vec3 lamp=mix(vec3(.014,1.199,.02),vec3(.13,.821,.065),ending);
      vec3 toLight=lamp-p;
      float l2=dot(toLight,toLight);
      float lampFace=sat(dot(N,normalize(toLight)));
      float warm=(.17+.83*lampFace)*(.095+ending*.008)/(.044+l2);
      vec3 gold=vec3(1.,.641,.30);
      vec3 sky=mix(vec3(.674,.793,.954),vec3(1.09,.971,.855),ending);
      vec3 ambient=mix(vec3(.435,.482,.568),vec3(.763,.681,.605),ending);
      vec3 rgb=vec3(.1);
      vec2 wall=vec2(abs(N.z)>.5?p.x:p.z,p.y);
      float hard=pow(sat(dot(normalize(V+L),N)),46.);
      if((m>17.5 && m<24.5)||m>25.5){
        rgb=figure(m,N,V,nl,warm);
      } else if(m<.5) {
        vec2 coord=(abs(N.y)>.5?p.xz:wall);
        vec3 plaster=tex(coord*vec2(.395,-.414)+.13,vec2(1,0));
        float side=3.205-abs(p.x), rear=min(p.z+3.465,3.615-p.z);
        float corners=abs(N.z)>.5?side:rear;
        float decay=(.43+.57*smoothstep(-.12,.96,min(corners,min(p.y,2.915-p.y))));
        float pool=falloff2(vec2(p.x+.63*p.y-1.7,p.y-1.48),vec2(2.48,1.72));
        // Diffuse sash light, skewed along the plaster and softened at its edges.
        vec2 pane=vec2(p.x-.55*p.y+.51,p.y-.129*p.x-1.41);
        float beam=(1.-smoothstep(.98,1.87,abs(pane.x)))*(1.-smoothstep(.74,1.38,abs(pane.y)));
        beam*=.44+.56*smoothstep(.01,.27,min(abs(pane.x),abs(pane.y)));
        float behind=abs(N.z)>.5&&p.z<0.?1.:0.;
        vec3 vis=texture2D(lightMap,vec2((p.x+3.21)/6.42,p.y/2.92*.5+1.)*(2./3.)).rgb;
        float ao=mix(1.,vis.r,behind);
        float light=mix(nl,vis.g*(.4+.6*nl),behind);
        vec3 illumination=ambient*.43+sky*(.13*nl+pool*.254+.39*beam*behind)*light;
        rgb=(plaster*.88+.026)*illumination*decay*(.25+.75*ao);
        rgb+=gold*warm*.27;
        rgb+=sky*.162*behind*falloff2(p.xy-vec2(2.3,1.36),vec2(.926,1.055));
      } else if(m<1.5) {
        vec3 oak=tex(p.xz/vec2(2.14,1.51)+.17,vec2(0,1));
        vec3 vis=texture2D(lightMap,(p.xz+vec2(3.21,3.47))/vec2(6.42,7.1)*(2./3.)).rgb;
        float lit=falloff2(vec2(p.z-.37*p.x-.09,p.x-1.05),vec2(1.64,2.91));
        float ao=vis.r*(.58+.42*smoothstep(0.,.64,min(3.2-abs(p.x),3.54-abs(p.z-.075))));
        vec3 reflection=sky*(.078+.34*hard+.21*edge)*lit*vis.g*(.32+oak.g*2.);
        rgb=(oak*vec3(.77,.85,.965)*(ambient*.48+sky*(.10+lit*.63)*vis.g)+reflection)*ao;
        rgb+=gold*warm*ao*.21;
      } else if(m<3.5||abs(m-16.)<.5) {
        bool table=abs(m-2.)<.5&&abs(p.y-.729)<.006&&abs(p.z)<.418&&p.x<.676&&p.x>-.462;
        vec2 uv=abs(N.y)>.56?p.xz:wall;
        if(abs(N.y)<.56&&m>2.5)uv=uv.yx;
        vec3 oak=tex((uv+vec2(.61,.51))/vec2(1.39,.965),vec2(0,0));
        vec3 timber=(oak*vec3(.9,1.05,1.26)+.039)*grain*(m<2.5?1.:.75);
        vec3 vis=vec3(1.);
        if(table) {
          vec2 lm=(p.xz+vec2(.46,.4165))/vec2(1.134,.833);
          vis=texture2D(lightMap,(vec2(2.,ending)+clamp(lm,.003,.997))/3.).rgb;
          warm=mix(warm*(.38+.62*vis.b),vis.b*.81,ending);
        }
        float ao=(.39+.61*smoothstep(0.,.24,p.y))*(.23+.77*vis.r);
        float lobe=pow(sat(dot(N,normalize(V+normalize(toLight)))),22.);
        float shine=pow(sat(dot(N,normalize(V+L))),16.);
        rgb=timber*(ambient*.56+sky*vis.g*(nl*.69+.09*N.y)+gold*warm*1.62);
        rgb+=sky*(.182*shine+.075*edge)*vis.g*nl+gold*warm*(.09+.36*lobe);
        rgb*=ao;
      } else if(m<4.5) {
        vec2 uv=vec2(atan(N.z,N.x)*.75,p.y*3.);
        vec3 stone=tex(uv,vec2(1,1));
        float rim=.045+.16*edge;
        vec3 base=(.48*stone+.167)*vec3(1.12,.99,.91)+.038;
        float ao=.43+.57*smoothstep(.725,.79,p.y);
        rgb=base*(ambient*.55+sky*(.69*nl+.2*N.y)+gold*warm*.84);
        rgb+=(sky*(.28*hard+rim*nl)+gold*warm*(.036+.176*edge));
        rgb*=ao;
      } else if(m<6.5) {
        rgb=vec3(.175,.205,.104)*grain*(ambient*.65+nl*sky*.65+warm*gold*.72);
      } else if(m<7.5) {
        vec2 uv=p.xy-lamp.xy;
        float r=length(uv);
        float az=atan(uv.y,uv.x);
        float axis=mod(az-1.28+3.14159/5.,6.28318/5.)-3.14159/5.;
        float crossVein=sin(az*54.+2.*sin(r*88.))*.057;
        float fibre=fleck((p.xy+p.zz*vec2(.21,.86))*7.);
        float veins=sin(az*86.+sin(80.*r+az*3.)*2.)*.082+crossVein;
        veins-=.24*exp(-abs(axis)*26.)+.035*cos(axis*34.);
        float translucent=smoothstep(.017,.098,r)+veins+1.3*(fibre-.36);
        float tint=ending>.5?.35+fibre*.80:sat(.17+.72*translucent);
        rgb=mix(vec3(.88,.535,.227),vec3(1.05,.954,.805),tint);
        rgb*=1.-ending*.032;
      } else if(m<8.5) {
        rgb=vec3(.83,.497,.196)*(.67+.28*nl)+gold*.13;
      } else if(abs(m-12.)<.5){
        rgb=sky*(.94-.23*p.y+.05*fleck(wall))+gold*ending*.19;
      } else if(m>24.5){
        rgb=sky*(.18+.185*nl+.26*abs(N.x)+.19*fleck(wall))*(.65+.35*p.y/2.72);
      } else {
        vec3 base=m<13.5?vec3(.48,.32,.12):m<14.5?vec3(.58,.52,.421):vec3(.134,.105,.09);
        rgb=base*(ambient*.6+sky*nl*.5+gold*warm)+sky*.35*hard;
      }
      if(ending<.5) {
        float shadow=wisp(-V,vec3(.928,1.109,-.015),vec3(.166,.26,.142),depth);
        shadow+=.84*wisp(-V,vec3(1.04,.886,-.026),vec3(.212,.294,.24),depth);
        shadow+=.35*wisp(-V,vec3(.937,.98,-.085),vec3(.158,.21,.192),depth);
        rgb*=1.-.737*sat(shadow*.83);
        // Light scattered around the bloom, clipped by depth in world space.
        float along=dot(lamp-eye,-V);
        float d=length(lamp-eye+V*along);
        float mist=exp(-d*d*44.)*.185+exp(-d*d*10.)*.117;
        rgb+=vec3(1.,.675,.29)*mist*smoothstep(-.185,.115,depth-along)*step(.01,along)
          *(m>6.5&&m<8.5?.38:1.);
      }
      if(ending>.5) {
        float glow=wisp(-V,vec3(.116,.744,.066),vec3(.415,.119,.257),depth);
        rgb+=gold*.118*glow;
      }
      float haze=1.-exp(-.049*max(depth-1.,0.));
      rgb=mix(rgb,mix(vec3(.181,.214,.255),vec3(.547,.424,.322),ending),haze);
      vec2 film=gl_FragCoord.xy/screen-.5;
      rgb*=1.055-.36*dot(film,film);
      rgb+=vec3(.009,.011,.018)+(hash(gl_FragCoord.xy)-.5)*.017;
      gl_FragColor=vec4(rgb,1.);
    }`;
  function glRenderer(canvas, request) {
    const options={
      alpha: false,
      antialias: true,
      powerPreference: 'default',
      preserveDrawingBuffer: false
    };
    const modern=canvas.getContext('webgl2',options);
    const gl=modern||canvas.getContext('webgl',options);
    if (!gl) throw Error('no WebGL');
    function shader(type, src) {
      if(modern){
        const vert=type===gl.VERTEX_SHADER;
        src=src.replaceAll('attribute ', 'in ').replaceAll('varying ',vert?'out ':'in ')
               .replaceAll('texture2D(', 'texture(').replace('gl_FragColor', 'pixel');
        src='#version 300 es\n'+(vert?'':'out highp vec4 pixel;\n')+src;
      }
      const o = gl.createShader(type);
      gl.shaderSource(o, src);
      gl.compileShader(o);
      if (!gl.getShaderParameter(o, gl.COMPILE_STATUS)) throw Error(gl.getShaderInfoLog(o));
      return o;
    }
    const program = gl.createProgram();
    gl.attachShader(program, shader(gl.VERTEX_SHADER, vertex));
    gl.attachShader(program, shader(gl.FRAGMENT_SHADER, fragment));
    gl.linkProgram(program);
    if (!gl.getProgramParameter(program, gl.LINK_STATUS)) throw Error(gl.getProgramInfoLog(program));
    gl.useProgram(program);
    const list = model.groups.map(data => {
      const buf = gl.createBuffer();
      gl.bindBuffer(gl.ARRAY_BUFFER, buf);
      gl.bufferData(gl.ARRAY_BUFFER, data, gl.STATIC_DRAW);
      return [buf, data.length / 8];
    });
    const attrs = ['aP', 'aN', 'aM', 'aV'].map(s => gl.getAttribLocation(program, s));
    const un = Object.fromEntries(['eye', 'forwardV', 'rightV', 'upV', 'lens', 'ending', 'screen', 'surfaces', 'lightMap', 'portrait', 'profile'].map(s => [s, gl.getUniformLocation(program, s)]));
    const textures = images.map(im => {
      const tex = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D,tex);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR);
      gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.LINEAR);
      gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,1,1,0,gl.RGBA,gl.UNSIGNED_BYTE,new Uint8Array([55,49,44,255]));
      function upload(){
        gl.bindTexture(gl.TEXTURE_2D,tex);
        gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,im);
        if(modern) {
          gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.LINEAR_MIPMAP_LINEAR);
          gl.generateMipmap(gl.TEXTURE_2D);
        }
        request();
      }
      if(im.complete && im.naturalWidth) upload();
      else im.addEventListener('load',upload,{once:true});
      return tex;
    });
    gl.enable(gl.DEPTH_TEST);
    gl.depthFunc(gl.LEQUAL);
    gl.disable(gl.CULL_FACE);
    gl.clearColor(.12, .12, .13, 1);
    return {
      kind: 'webgl',
      draw(cam, end, w, h, moving) {
        const ratio = Math.min(window.devicePixelRatio || 1, 1.8, Math.sqrt((moving?980000:2760000) / (w * h)));
        const pw = Math.max(1, Math.round(w * ratio)),
          ph = Math.max(1, Math.round(h * ratio));
        if (canvas.width !== pw || canvas.height !== ph) {
          canvas.width = pw;
          canvas.height = ph;
        }
        gl.viewport(0, 0, pw, ph);
        gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
        ['surfaces','lightMap','portrait','profile'].forEach((key,i) => {
          gl.activeTexture(gl.TEXTURE0+i);
          gl.bindTexture(gl.TEXTURE_2D,textures[i===3 && end==='b'?4:i]);
          gl.uniform1i(un[key],i);
        });
        gl.uniform2f(un.screen,pw,ph);
        gl.uniform3fv(un.eye, cam.eye);
        gl.uniform3fv(un.forwardV, cam.forward);
        gl.uniform3fv(un.rightV, cam.right);
        gl.uniform3fv(un.upV, cam.up);
        gl.uniform2f(un.lens, cam.lens * h / w, cam.lens);
        gl.uniform1f(un.ending, end === 'b' ? 1 : 0);
        for (const g of [0, end === 'a' ? 1 : 2]) {
          gl.bindBuffer(gl.ARRAY_BUFFER, list[g][0]);
          [3, 3, 1, 1].forEach((size, i) => {
            gl.enableVertexAttribArray(attrs[i]);
            gl.vertexAttribPointer(attrs[i], size, gl.FLOAT, false, 32, [0, 12, 24, 28][i]);
          });
          gl.drawArrays(gl.TRIANGLES, 0, list[g][1]);
        }
      }
    };
  }

  // With GPU acceleration disabled, rasterise the same geometry into a depth
  // buffer, then shade only the nearest surface at each pixel. The moving
  // preview is smaller so software rasterisation does not delay input.
  function cpuRenderer(canvas, request) {
    const ctx = canvas.getContext('2d', {alpha:false});
    const textures = images.map(im => {
      const tex={w:1,h:1,data:new Uint8Array([55,52,50,255])};
      function load(){
        const c=document.createElement('canvas');
        tex.w=c.width=im.naturalWidth;
        tex.h=c.height=im.naturalHeight;
        const surface=c.getContext('2d');
        surface.drawImage(im,0,0);
        tex.data=surface.getImageData(0,0,c.width,c.height).data;
        request();
      }
      if(im.complete&&im.naturalWidth)load();
      else im.addEventListener('load',load,{once:true});
      return tex;
    });
    const dot=(a,b)=>a[0]*b[0]+a[1]*b[1]+a[2]*b[2];
    const sat=x=>Math.max(0,Math.min(1,x));
    const offset=(im,u,v)=>4*((sat(u)*(im.w-1)|0)+(sat(v)*(im.h-1)|0)*im.w);
    const mirror=x=>1-Math.abs(2*(x*.5-Math.floor(x*.5))-1);
    const tile=(u,v,k)=>offset(textures[0],(k%2)*.5+.005+.49*mirror(u),(k>1?.5:0)+.005+.49*mirror(v));
    const sq=x=>x*x;
    let w=0,h=0,frame,depth,face,cam,fo,side;
    const pieces=model.groups.map(data=>{
      const faces=[];
      for(let j=0;j<data.length;j+=24) {
        const m=data[j+6];
        const n=[0,1,2].map(k=>(data[j+3+k]+data[j+11+k]+data[j+19+k])/3);
        const pts=[0,1,2].map(k=>data.subarray(j+8*k,j+8*k+3));
        faces.push({pts,m,n,grain:data[j+7]});
      }
      return faces;
    });
    function scan(a,b,c,t) {
      const ax=a[0],ay=a[1],bx=b[0],by=b[1],cx=c[0],cy=c[1];
      const x0=Math.max(0,Math.floor(Math.min(ax,bx,cx))),x1=Math.min(w-1,Math.ceil(Math.max(ax,bx,cx)));
      const y0=Math.max(0,Math.floor(Math.min(ay,by,cy))),y1=Math.min(h-1,Math.ceil(Math.max(ay,by,cy)));
      if(x0>x1||y0>y1)return;
      const d=(by-cy)*(ax-cx)+(cx-bx)*(ay-cy);
      if(Math.abs(d)<.0001)return;
      const cut=t.m===27||t.m===18||t.m===21||t.m===24;
      for(let y=y0;y<=y1;y++)for(let x=x0;x<=x1;x++){
        const l=((by-cy)*(x+.5-cx)+(cx-bx)*(y+.5-cy))/d;
        const r=((cy-ay)*(x+.5-cx)+(ax-cx)*(y+.5-cy))/d;
        if(l<0||r<0||l+r>1)continue;
        const z=l*a[2]+r*b[2]+(1-l-r)*c[2],i=y*w+x;
        if(z<=depth[i])continue;
        if(cut){
          const u=(x+.5-w/2)/fo,v=(h/2-y-.5)/fo;
          const X=cam.eye[0]+(cam.forward[0]+u*cam.right[0]+v*cam.up[0])/z;
          const Y=cam.eye[1]+(cam.forward[1]+v*cam.up[1])/z;
          const px=1024+X*1000,py=1518-Y/.000975;
          if(side.data[offset(side,px/1024,py/1536)+3]<98||t.m===27&&py>259&&px>439) continue;
        }
        depth[i]=z;
        face[i]=t;
      }
    }
    function poly(t){
      let q=t.pts.map(v=>{
        const d=[v[0]-cam.eye[0],v[1]-cam.eye[1],v[2]-cam.eye[2]];
        return [dot(d,cam.right),dot(d,cam.up),dot(d,cam.forward)];
      });
      const near=.042;
      if(q[0][2]<near||q[1][2]<near||q[2][2]<near){
        const clipped=[];
        let a=q[2];
        for(const b of q){
          if((a[2]<near)!==(b[2]<near)){
            const t=(near-a[2])/(b[2]-a[2]);
            clipped.push([a[0]+t*(b[0]-a[0]),a[1]+t*(b[1]-a[1]),near]);
          }
          if(b[2]>=near)clipped.push(b);
          a=b;
        }
        q=clipped;
      }
      if(q.length<3)return;
      for(const v of q){
        v[0]=w/2+v[0]*fo/v[2];
        v[1]=h/2-v[1]*fo/v[2];
        v[2]=1/v[2];
      }
      for(let i=1;i+1<q.length;i++)scan(q[0],q[i],q[i+1],t);
    }
    function finish(warm){
      const base=textures[0].data,baked=textures[1],axial=textures[2];
      const pixels=frame.data;
      const {eye,forward,right,up}=cam;
      for(let i=0;i<w*h;i++){
        const t=face[i];
        if(!t||!depth[i])continue;
        const a=(i%w+.5-w/2)/fo,b=(h/2-(i/w|0)-.5)/fo;
        const dx=forward[0]+a*right[0]+b*up[0],dy=forward[1]+b*up[1],dz=forward[2]+a*right[2]+b*up[2];
        const x=eye[0]+dx/depth[i],y=eye[1]+dy/depth[i],z=eye[2]+dz/depth[i];
        const n=t.n,m=t.m;
        const nl=sat(n[0]*.745+n[1]*.574+n[2]*.339);
        const wall=Math.abs(n[2])>.5?x:z,top=Math.abs(n[1])>.54;
        const lamp=.096/(.057+sq(x-(warm?.13:.014))+sq(y-(warm?.821:1.199))+sq(z-.02));
        let light=.41+nl*.59+.22*warm+lamp*.25, r=0,g=0,blue=0,k=-1;
        if(m>=18&&m!==25) {
          const px=1024+x*1000,py=1518-y/.000975;
          const head=m===18||m===27||m===26;
          const s=offset(side,px/1024,py/1536);
          const f=offset(axial,(dx<0?315-z*768:929+z*768)/1254,(head?36+(py-40)*.761:py*.813)/1254);
          const mix=m===21||m===24||m===20||(!head&&py>335&&py<658)?0:sat((Math.abs(dx)*depth[i]*Math.abs(x-eye[0])-.23)*1.9)*axial.data[f+3]/255;
          const amount=side.data[s+3]/255;
          light=(.84+.12*nl+.10*warm+lamp*.16)*t.grain;
          for(let j=0;j<3;j++){
            const v=side.data[s+j]*amount+30*(1-amount);
            pixels[4*i+j]=(v+(axial.data[f+j]-v)*mix)*light*(warm?1.06-.082*j:.94+.043*j)+lamp*(15-6*j);
          }
          continue;
        }
        if(m===0){
          k=tile(wall*.395+.13,-y*.414+.13,1);
          light=.22+.15*warm+.085*nl+.235*Math.exp(-sq((wall-.55*y+.51)/1.57)-sq((y-.12*x-1.41)/1.06));
          if(z< -3.45)light*=baked.data[offset(baked,(x+3.21)/9.63,2/3+y/8.76)]/255;
          light*=.65+.35*sat(Math.min(y,2.92-y)*1.28);
        }else if(m===1){
          k=tile(x/2.14+.17,z/1.51+.17,2);
          const l=offset(baked,(x+3.21)/9.63,(z+3.47)/10.65);
          light=(.27+.16*warm+.43*baked.data[l+1]/255)*baked.data[l]/255;
        }else if(m===2||m===3||m===16){
          k=tile(((top?x:wall)+.61)/1.39,((top?z:y)+.51)/.965,0);
          light*=m===2?1:.68;
          if(m===2&&Math.abs(y-.729)<.006&&Math.abs(z)<.42){
            const l=offset(baked,(2+(x+.46)/1.134)/3,(warm+(z+.4165)/.833)/3);
            light*=.19+.81*baked.data[l]/255;
          }
        }else if(m===4) {
          k=tile(wall*3,y*3,3);
          light*=.9+.29*lamp;
        }else if(m===7){
          r=255;g=226;blue=159;light=1;
        }else if(m===25||m===12){
          r=172;g=179;blue=203;
        }else{
          const pigment=model.palette[m]; r=255*pigment[0];g=255*pigment[1];blue=255*pigment[2];
        }
        if(k>=0){r=base[k];g=base[k+1];blue=base[k+2];}
        let glow=lamp*13;
        if(!warm){
          const len=dx*dx+dy*dy+dz*dz;
          let d=Math.max(0,Math.min(1/depth[i],((.96-eye[0])*dx+(1.04-eye[1])*dy-eye[2]*dz)/len));
          light*=1-.65*Math.exp(-sq((eye[0]+dx*d-.96)/.197)-sq((eye[1]+dy*d-1.04)/.319)-sq((eye[2]+dz*d)/.18));
          d=Math.max(0,Math.min(1/depth[i],((.014-eye[0])*dx+(1.199-eye[1])*dy+(.02-eye[2])*dz)/len));
          glow+=52*Math.exp(-30*(sq(eye[0]+dx*d-.014)+sq(eye[1]+dy*d-1.199)+sq(eye[2]+dz*d-.02)));
        }
        pixels[4*i]=r*light*(warm?1.11:.85)+glow+4;
        pixels[4*i+1]=g*light+glow*.66+5;
        pixels[4*i+2]=blue*light*(warm?.91:1.19)+glow*.27+9;
      }
      ctx.putImageData(frame,0,0);
    }
    return {
      kind:'canvas',
      draw(camera,end,W,H,moving){
        const scale=Math.min(1,Math.sqrt((moving?100000:620000)/(W*H)));
        const nw=Math.round(W*scale),nh=Math.round(H*scale);
        if(nw!==w||nh!==h){
          w=canvas.width=nw;h=canvas.height=nh;
          frame=ctx.createImageData(w,h);
          depth=new Float32Array(w*h);
          face=new Array(w*h);
        }
        new Uint32Array(frame.data.buffer).fill(0xff171414);
        cam=camera;fo=h/2*cam.lens;
        side=textures[end==='b'?4:3];
        depth.fill(0);
        for(const g of [0,end==='a'?1:2]) for(const t of pieces[g])poly(t);
        finish(end==='b'?1:0);
      }
    };
  }

  window.makeRoomRenderer = function (canvas, request) {
    try {
      return {
        canvas,
        renderer: glRenderer(canvas, request)
      };
    } catch (error) {
      console.warn("Using software rendering for the room.",error.message);
      const repl = canvas.cloneNode(false);
      canvas.replaceWith(repl);
      return {
        canvas: repl,
        renderer: cpuRenderer(repl, request)
      };
    }
  };
})();
