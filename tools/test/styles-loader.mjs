export async function load(url,context,nextLoad){
  if(new URL(url).pathname.endsWith('.css'))return {format:'module',source:'export default {};',shortCircuit:true};
  if(/\.(png|jpe?g|webp|svg)$/.test(new URL(url).pathname))return {format:'module',source:`export default ${JSON.stringify(url)};`,shortCircuit:true};
  return nextLoad(url,context);
}
