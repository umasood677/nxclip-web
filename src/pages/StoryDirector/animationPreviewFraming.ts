/** Detect uniform near-black edge padding, rather than dark areas within the picture. */
export function animationPreviewFillScale(data:ArrayLike<number>,width:number,height:number):number{
 const black=(x:number,y:number)=>{const i=(y*width+x)*4;return data[i]<=8&&data[i+1]<=8&&data[i+2]<=8;};
 const row=(y:number)=>{let n=0;for(let x=0;x<width;x++)if(black(x,y))n++;return n/width>=.98;};
 const column=(x:number)=>{let n=0;for(let y=0;y<height;y++)if(black(x,y))n++;return n/height>=.98;};
 let top=0,bottom=0,left=0,right=0;
 while(top<height*.2&&row(top))top++;while(bottom<height*.2&&row(height-bottom-1))bottom++;
 while(left<width*.2&&column(left))left++;while(right<width*.2&&column(width-right-1))right++;
 // Bilateral, balanced borders only. Reject dark full frames and one-sided scene shadows.
 const vertical=top>=2&&bottom>=2&&Math.abs(top-bottom)<=2&&top<height*.2&&bottom<height*.2?Math.min(top,bottom):0;
 const horizontal=left>=2&&right>=2&&Math.abs(left-right)<=2&&left<width*.2&&right<width*.2?Math.min(left,right):0;
 return Math.min(1.6,Math.max(height/(height-2*vertical),width/(width-2*horizontal)));
}
export function savedAnimationFillScale(video:HTMLVideoElement):number{
 if(video.readyState<2)return 1;
 try{const canvas=document.createElement('canvas');canvas.width=128;canvas.height=72;const context=canvas.getContext('2d',{willReadFrequently:true});if(!context)return 1;context.drawImage(video,0,0,128,72);return animationPreviewFillScale(context.getImageData(0,0,128,72).data,128,72);}catch{return 1;}
}
