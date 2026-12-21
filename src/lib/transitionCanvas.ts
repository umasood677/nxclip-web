import {transitionFragmentShader} from '@/lib/storyCore/contracts/transition-kernel';
import type {TransitionOptions} from '@/lib/storyCore/contracts/transition-catalog';
export function createTransitionCanvas(canvas:HTMLCanvasElement){
 const gl=canvas.getContext('webgl',{alpha:false,preserveDrawingBuffer:false});if(!gl)throw Error('Transition preview needs WebGL. Use Rendered preview on this device.');
 const shader=(type:number,source:string)=>{const s=gl.createShader(type)!;gl.shaderSource(s,source);gl.compileShader(s);if(!gl.getShaderParameter(s,gl.COMPILE_STATUS)){const error=gl.getShaderInfoLog(s);gl.deleteShader(s);throw Error('Transition shader: '+error);}return s;};
 const vertex=shader(gl.VERTEX_SHADER,'attribute vec2 position;varying vec2 texturePosition;void main(){texturePosition=vec2((position.x+1.0)/2.0,1.0-(position.y+1.0)/2.0);gl_Position=vec4(position,0.0,1.0);}');
 const buffer=gl.createBuffer();gl.bindBuffer(gl.ARRAY_BUFFER,buffer);gl.bufferData(gl.ARRAY_BUFFER,new Float32Array([-1,-1,1,-1,-1,1,-1,1,1,-1,1,1]),gl.STATIC_DRAW);
 const textures=[0,1].map(()=>{const t=gl.createTexture()!;gl.bindTexture(gl.TEXTURE_2D,t);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_S,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_WRAP_T,gl.CLAMP_TO_EDGE);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MIN_FILTER,gl.NEAREST);gl.texParameteri(gl.TEXTURE_2D,gl.TEXTURE_MAG_FILTER,gl.NEAREST);return t;});
 let program:WebGLProgram|null=null,key='';const programs=new Map<string,WebGLProgram>();
 const staging=[document.createElement('canvas'),document.createElement('canvas')];
 const picture=(source:CanvasImageSource,index:number)=>{
  const c=staging[index];if(c.width!==canvas.width)c.width=canvas.width;if(c.height!==canvas.height)c.height=canvas.height;const ctx=c.getContext('2d')!;
  const image=source as HTMLVideoElement&HTMLCanvasElement;
  const width=image.videoWidth||image.width,height=image.videoHeight||image.height;if(!width||!height)throw Error('Waiting for source frame');
  const ratio=Math.max(c.width/width,c.height/height);ctx.drawImage(source,(c.width-width*ratio)/2,(c.height-height*ratio)/2,width*ratio,height*ratio);return c;
 };
 return {draw(a:CanvasImageSource,b:CanvasImageSource,progress:number,type:string,options:TransitionOptions={}){
  if(gl.isContextLost())throw Error('Graphics preview was interrupted. Refresh or use Rendered preview.');
  const next=type+JSON.stringify(options);if(next!==key){const cached=programs.get(next);if(cached){program=cached;key=next;}else{const fragment=shader(gl.FRAGMENT_SHADER,transitionFragmentShader(type,options));program=gl.createProgram()!;gl.attachShader(program,vertex);gl.attachShader(program,fragment);gl.linkProgram(program);gl.deleteShader(fragment);if(!gl.getProgramParameter(program,gl.LINK_STATUS))throw Error('Transition preview could not initialize');key=next;programs.set(key,program);}}
  gl.useProgram(program);gl.viewport(0,0,canvas.width,canvas.height);gl.bindBuffer(gl.ARRAY_BUFFER,buffer);const position=gl.getAttribLocation(program!,'position');gl.enableVertexAttribArray(position);gl.vertexAttribPointer(position,2,gl.FLOAT,false,0,0);
  [a,b].forEach((source,index)=>{gl.activeTexture(gl.TEXTURE0+index);gl.bindTexture(gl.TEXTURE_2D,textures[index]);gl.texImage2D(gl.TEXTURE_2D,0,gl.RGBA,gl.RGBA,gl.UNSIGNED_BYTE,picture(source,index));gl.uniform1i(gl.getUniformLocation(program!,index?'sourceB':'sourceA'),index);});
  gl.uniform1f(gl.getUniformLocation(program!,'progress'),Math.max(0,Math.min(1,progress)));gl.uniform2f(gl.getUniformLocation(program!,'resolution'),canvas.width,canvas.height);gl.drawArrays(gl.TRIANGLES,0,6);
 },dispose(){for(const cached of programs.values())gl.deleteProgram(cached);programs.clear();gl.deleteShader(vertex);gl.deleteBuffer(buffer);textures.forEach(t=>gl.deleteTexture(t));gl.getExtension('WEBGL_lose_context')?.loseContext();}};
}
