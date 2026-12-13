varying vec3 P, N, base;
varying vec4 properties;
varying vec2 vUv;
uniform vec4 room;
uniform vec4 lights[16];
uniform vec3 hue[16];
uniform sampler2D contact,oak,wood,linen,marble,silk,mist,autumn,pines;
uniform highp sampler3D volume;
uniform sampler2D studio,notebook,aurora,tortoni,veins;
uniform float quick;
uniform samplerCube reflection;
uniform vec3 probe,gridOrigin,gridSize;
uniform float capture,daytime,night;

float density(vec3 pos,float level){
  vec3 uv=(pos-gridOrigin)/gridSize;
  return textureLod(volume,uv,level).r;
}
float shadow(vec3 dir,vec3 start,float d){
 if(quick>.5){
   float a=density(start+dir*min(d*.58,.18),1.5);
   float b=density(start+dir*min(d*.7,.71),2.73);
   return exp(-2.6*(a+b));
 }
 float occ=density(start+dir*min(d*.55,.14),1.25);
 occ+=density(start+dir*min(d*.62,.34),1.9);
 occ+=density(start+dir*min(d*.7,.62),2.5);
 occ+=density(start+dir*min(d*.72,1.16),3.15);
 return exp(-1.3*occ);
}
vec3 projected(vec3 ray){
 vec3 hi=vec3(room.z,3.8,room.w),lo=vec3(room.x,0.,room.y);
 vec3 t=max((hi-P)/ray,(lo-P)/ray);
 return P+ray*max(0.,min(t.x,min(t.y,t.z)))-probe;
}
void main(){
 vec3 n=normalize(N)*(gl_FrontFacing?1.:-1.);
 vec3 eye=normalize(cameraPosition-P);
 float nv=clamp(dot(eye,n),0.,1.);
 #ifdef GLASS
 // Keep double-sided glass out of its own reflection.
 if(capture>.5){gl_FragColor=vec4(0.);return;}
 vec3 image=textureLod(reflection,projected(reflect(-eye,n)),.6).rgb;
 float edge=pow(1.-nv,4.);
 gl_FragColor=vec4(image*.77+vec3(.043,.072,.075),.095+.48*edge);
 return;
 #endif
 float gloss=properties.x, metal=properties.y, emit=properties.w;
 int tex=int(properties.z+.5);
 vec3 color=base;
 // The exterior below the apartment is outside the lighting volume. Clamping
 // to its bottom layer would project balcony furniture shadows onto the quay.
 if(P.y<gridOrigin.y){
   float depth=smoothstep(0.,20.,-P.y);
   vec3 light=mix(vec3(.235,.158,.118),vec3(.70,.73,.81),daytime);
   light=mix(light,vec3(.078,.052,.082),night);
   light*=mix(vec3(1.),vec3(.38,.50,.68),depth);
   light*=.78+.47*n.y-.16*n.x;
   gl_FragColor=vec4(color*light,1.);
   return;
 }
 // A silvered mirror reflects the room without a diffuse light wash.
 if(tex==16 && capture<.5){
   vec3 reflected=textureLod(reflection,projected(reflect(-eye,n)),.22).rgb;
   gl_FragColor=vec4(reflected*color,1.);
   return;
 }
 vec2 uv=abs(n.y)>.6 ? P.xz : vec2(abs(n.x)>.6?P.z:P.x,P.y);
 if(tex>=10 && tex<=12){
   vec3 picture;
   if(tex==12)picture=texture2D(aurora,vUv).rgb*.68;
   else if(tex==11)picture=texture2D(notebook,vUv).rgb;
   else picture=texture2D(studio,vUv).rgb;
   gl_FragColor=vec4(picture*(.67+.29*nv)+.003,1.);
   return;
 }
 if(tex==1){
   vec3 grain=texture2D(oak,P.xz/3.6).rgb;
   color*=grain*1.3;
   gloss+=.5*(grain.r-.32);
 }else if(tex==2){
   color*=texture2D(wood,uv*vec2(.39,.81)).rgb*1.85;
 }else if(tex==3){
   color*=texture2D(linen,uv*1.32).rgb*1.62;
 }else if(tex==4){
   vec3 v=texture2D(marble,uv*.56).rgb;
   color=color.r<.1?color+pow(1.-v.r,3.)*.94:color*v;
 }else if(tex==5)color*=texture2D(silk,vUv).rgb;
 else if(tex==6)color*=texture2D(mist,vUv).rgb;
 else if(tex==7)color*=texture2D(autumn,vUv).rgb;
 else if(tex==8)color*=texture2D(pines,vUv).rgb;
 else if(tex==14)color*=texture2D(tortoni,vUv).rgb;
 else if(tex==15){
   // World projection keeps the stone continuous around the recessed basin
   // and across adjacent slabs, with a wider sweep on the walls.
   vec2 q=abs(n.y)>.6?uv*.255:uv*vec2(.175,.235);
   float vein=texture2D(veins,q).g;
   if(color.r<.2)color+=pow(1.-vein,3.)*.65;
   else color*=.038+vein*vein*1.63;
 }
 else if(tex==17){
   // Pale exterior stone with fine mineral variation at arm's length.
   float grain=texture2D(linen,uv*1.81).r;
   float cloud=texture2D(veins,uv*.88).g;
   color*=.86+.15*grain+.094*cloud;
 }
 else if(tex==9){ if (n.z<.95 && n.x<.95){gl_FragColor=vec4(.001);return;}
   float fire=texture2D(linen,vUv).r;
   vec2 q=vUv;
   float f=0.;
   for(float i=0.;i<47.;i++){
     float x=fract(sin(i*72.217)*781.12);
     float h=.22+.63*fract(sin(83.43*i)*6262.88);
     float t=clamp(q.y/h,0.,1.);
     float a=x+.027*sin(7.*t+i)*t+.065*cos(i)*t;
     float w=.04*(1.-t)*(.6+.4*sin(t*9.+i));
     f+=max(0.,w-abs(q.x-a))*max(0.,1.-t)*153.;
   }
   float mask=smoothstep(0.,.09,min(q.x,1.-q.x));
   f=min(3.85,(f*fire+exp(-q.y*7.)*1.3)*mask);
   gl_FragColor=vec4(vec3(.95*f,.28*f*f,.024*f*f*f)+.003,1.);
   return;
 }
 vec3 origin=P+n*.055;
 float nearOcc=density(origin,1.);
 float middle=density(P+n*.105,2.1);
 float farOcc=density(P+n*.235,3.3);
 float large=density(P+n*.48,4.25);
 float ao=exp(-1.06*nearOcc-.85*middle-1.23*farOcc-1.46*large);
 if(P.y<.034 && n.y>.94){
    ao*=texture2D(contact,(P.xz-gridOrigin.xz)/gridSize.xz).r;
 }
 vec3 amb=mix(vec3(.24,.158,.116),vec3(.65,.66,.72),daytime);
 amb=mix(amb,vec3(.112,.047,.065),night);
 amb*=.79+.32*n.y+.2*smoothstep(.1,2.6,P.y);
 vec3 diffuse=amb, spec=vec3(0.);
 float fres=pow(1.-nv,4.);
 float lightScale=mix(1.,.48,daytime);
 float shine=exp2(4.+6.*gloss);
 for(int i=0;i<16;i++){
  vec4 l=lights[i];
  if(l.w<0.)break;
  vec3 D=l.xyz-P;
  float d2=dot(D,D)+.0001;
  if(d2>=32. && l.w!=1.)continue;
  float d=sqrt(d2);
  vec3 dir=D/d;
  float cosine=dot(n,dir);
  bool windowLight=l.w==1.;
  vec3 energy=hue[i];
  if(windowLight)energy*=mix(mix(vec3(.48,.61,1.),vec3(1.07,.94,.81)*3.3,daytime),vec3(.27,.39,.88)*.45,night);
  else {
    vec3 tint=mix(vec3(1.3,.53,.44),vec3(1.42,.082,.12),smoothstep(1.7,3.6,P.y));
    energy*=lightScale*mix(vec3(1.),tint,night);
  }
  float attenuation=1./(d2+(windowLight?1.8:.14));
  if(l.w==2.)attenuation*=.18+1.52*pow(abs(dir.y),2.);
  if(l.w==3.)attenuation*=.12+1.6*smoothstep(.2,.83,dir.y);
  if(l.w==4.)attenuation*=.15+1.7*max(dir.y,0.);
  if(!windowLight)attenuation*=1.-smoothstep(10.,32.,d2);
  if(attenuation<.001)continue;
  float visibility=1.;
  if(cosine>0. && d>.17 && (windowLight||l.w==0.||l.w==2.)){
    visibility=.18+.82*shadow(dir,origin,d);
  }
  diffuse+=energy*attenuation*(.092+.84*max(0.,cosine)*visibility);
  if(gloss>.02 && cosine>0.){
    float h=max(0.,dot(n,normalize(eye+dir)));
    spec+=visibility*energy*attenuation*pow(h,shine)*gloss*(.2+shine*.014)*(.7+fres*2.)*mix(vec3(1.),color*3.,metal);
  }
 }
 if(tex==3)diffuse+=vec3(.175)*pow(1.-nv,2.5);
 vec3 radiance=diffuse*color*(1.-.4*metal)*ao+spec*sqrt(ao);
 if(gloss>.07 && capture<.5){
   vec3 r=projected(reflect(-eye,n));
   vec3 env=textureLod(reflection,r,(1.-gloss)*6.5).rgb;
   float strength=(.033+.29*fres)*gloss+.055*gloss*gloss;
   if(tex==1)strength*=2.5; else if (gloss>.8)strength*=1.9;
   radiance+=env*mix(vec3(strength),color*1.06,metal)*sqrt(ao);
 }
 if(emit>0.)radiance=color*(.42+emit*lightScale)*(.67+.33*nv)*mix(vec3(1.),vec3(1.,.49,.29),night*step(.1,emit));
 gl_FragColor=vec4(radiance,1.);
}
