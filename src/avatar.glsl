varying vec3 N,P,tint,local;
flat varying float kind;
varying float ao;
uniform samplerCube roomLight;
uniform float blink,night,speech;

vec3 film(vec3 x){
  return clamp((x*(2.51*x+.03))/(x*(2.43*x+.59)+.14),0.,1.);
}

void main(){
  vec3 n=normalize(N);
  vec3 eye=normalize(cameraPosition-P);
  float rim=pow(1.-max(0.,dot(eye,n)),3.);
  vec3 ray=reflect(-eye,n);
  vec3 key=normalize(vec3(-.7,.86,.68));
  vec3 side=normalize(vec3(.64,.52,-.75));
  float warm=max(0.,dot(n,key));
  float cool=max(0.,dot(n,side));
  vec3 world=textureLod(roomLight,ray,kind==3.?1.3:3.45).rgb;
  vec3 light=vec3(.31,.25,.23)*(.79+.37*n.y);
  light+=vec3(1.02,.79,.62)*warm+vec3(.61,.72,.96)*cool;
  light+=vec3(.24,.159,.115)*max(-n.y,0.);
  light*=mix(vec3(1.),vec3(.72,.56,.67),night);
  vec3 c=tint*light;
  float highlight=pow(max(0.,dot(ray,key)),42.);
  float edge=pow(max(0.,dot(ray,side)),16.);
  if(kind==3.){
    // Black glass, softbox catchlights and two recessed luminous eyes.
    c=vec3(.004,.006,.011)+world*vec3(.075,.084,.097);
    c+=vec3(.032,.046,.065)*smoothstep(.27,.98,ray.y);
    c+=vec3(.089,.09,.101)*pow(max(0.,dot(ray,normalize(vec3(-.34,.75,.75)))),13.);
    c+=vec3(.14,.17,.22)*rim;
    vec2 p=vec2(abs(local.x)-.089,local.y+.006);
    float d=length(vec2(p.x,max(abs(p.y)-.029*blink,0.)))-.017*blink;
    c+=vec3(1.,.84,.58)*(.33*exp(-max(0.,d)*57.)+3.2*(1.-smoothstep(-.001,.0018,d)));
    // A warm LED smile rounds into an open mouth as speech gets louder.
    vec2 lip=vec2(local.x,local.y+.087-.006*pow(min(abs(local.x)*25.,1.),2.));
    vec2 radius=vec2(.04-.012*speech,.005+.022*speech);
    float mouth=(length(lip/radius)-1.)*radius.y;
    c+=vec3(1.,.72,.39)*(.22*exp(-abs(mouth)*100.)+2.55*(1.-smoothstep(-.002,.002,mouth)));
  }else if(kind==4.){
    c=tint*(.47*light+world*.88+highlight*1.2+edge+.08+rim*.54);
  }else if(kind==5.){
    c+=world*(.043+.16*rim)+vec3(.26,.19,.14)*highlight+vec3(.33,.37,.43)*edge+rim*.15;
  }else{
    vec2 q=vec2(atan(local.x,local.z)*.16,local.y);
    float cotton=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.06711056,.00583715))));
    float rib=cos(q.x*588.);
    if(kind==2.)c*=.87+.13*rib*(1.-smoothstep(.002,.01,fwidth(q.x)));
    c*=.947+.106*cotton;
    c+=(vec3(.131,.12,.107)+tint*.26)*rim+.022*highlight;
  }
  c*=ao*(.39+.61*smoothstep(.016,.37,P.y));
  gl_FragColor=vec4(pow(film(c*.879),vec3(.4545)),1.);
}
