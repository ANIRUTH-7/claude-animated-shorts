// Final story treatments, kept deterministic per frame like the bridge grade pass.
import { Effect, BlendFunction } from "postprocessing";
import { Uniform, Vector3, Color } from "three";
import { FxSpec, LightName } from "./story";

const fragment = /* glsl */ `
uniform float uTime;
uniform float uGlitch;
uniform float uFlash;
uniform float uCrack;
uniform float uFog;
uniform vec3 uFogColor;
float hash(vec2 p){ return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453); }
float noise(vec2 p){ vec2 i=floor(p),f=fract(p); f=f*f*(3.0-2.0*f); return mix(mix(hash(i),hash(i+vec2(1,0)),f.x),mix(hash(i+vec2(0,1)),hash(i+vec2(1,1)),f.x),f.y); }
float crackLine(vec2 uv){
  float spine = .5 + .055*sin(uv.y*19.0) + .022*sin(uv.y*47.0);
  float d = abs(uv.x-spine);
  float mainLine = 1.0-smoothstep(.0015,.007,d);
  float b1 = abs(uv.x-(.5+.12*(uv.y-.34)+.018*sin(uv.y*65.0)));
  float branch1 = (1.0-smoothstep(.001,.005,b1))*smoothstep(.30,.34,uv.y)*(1.0-smoothstep(.34,.43,uv.y));
  float b2 = abs(uv.x-(.5-.11*(uv.y-.67)+.02*sin(uv.y*71.0)));
  float branch2 = (1.0-smoothstep(.001,.005,b2))*smoothstep(.62,.66,uv.y)*(1.0-smoothstep(.66,.76,uv.y));
  return max(mainLine,max(branch1,branch2));
}
void mainImage(const in vec4 inputColor, const in vec2 uv, out vec4 outputColor){
  vec2 p=uv;
  float band=floor(uv.y*38.0);
  float r=hash(vec2(band,floor(uTime*12.0)));
  if(uGlitch>.001 && r>.72) p.x+=(r-.5)*.12*uGlitch;
  vec3 col=texture2D(inputBuffer,p).rgb;
  if(uGlitch>.001){
    col.r=texture2D(inputBuffer,p+vec2(.009*uGlitch,0.0)).r;
    col.b=texture2D(inputBuffer,p-vec2(.009*uGlitch,0.0)).b;
  }
  float n=noise(uv*5.0+vec2(uTime*.07,-uTime*.04));
  float fogMask=uFog*(.25+.75*n)*smoothstep(.05,.95,1.0-uv.y);
  col=mix(col,uFogColor,clamp(fogMask,0.0,.32));
  if(uCrack>.001){
    float line=crackLine(uv);
    col=mix(col,vec3(.95,.91,.82),line*uCrack*.75);
    col=mix(col,vec3(.08,.05,.12),line*uCrack*.55);
  }
  float l=dot(col,vec3(.299,.587,.114));
  col=mix(vec3(l),col,1.12);
  col=(col-.5)*1.035+.5;
  float vig=smoothstep(.82,.25,length(p-.5));
  col*=mix(.82,1.0,vig);
  col=mix(col,vec3(1.0),clamp(uFlash,0.0,1.0));
  outputColor=vec4(clamp(col,0.0,1.0),inputColor.a);
}
`;

export class BorutoFxEffect extends Effect {
  constructor() {
    super("BorutoStoryFx", fragment, {
      blendFunction: BlendFunction.NORMAL,
      uniforms: new Map<string, Uniform>([
        ["uTime", new Uniform(0)], ["uGlitch", new Uniform(0)], ["uFlash", new Uniform(0)],
        ["uCrack", new Uniform(0)], ["uFog", new Uniform(0)], ["uFogColor", new Uniform(new Color("#b8c9e8"))],
      ]),
    });
  }
  updateStory(frame: number, spec: FxSpec, light: LightName) {
    const u = this.uniforms;
    u.get("uTime")!.value = frame / 30;
    u.get("uGlitch")!.value = spec.glitch ?? 0;
    u.get("uFlash")!.value = spec.flash ?? 0;
    u.get("uCrack")!.value = spec.crack ?? 0;
    u.get("uFog")!.value = spec.fog ?? 0;
    (u.get("uFogColor")!.value as Color).set(light === "dark" ? "#292442" : light === "golden" ? "#efb489" : "#b8d0ec");
  }
}
