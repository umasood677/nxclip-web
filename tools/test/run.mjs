import {readdir} from 'node:fs/promises';
import {spawn} from 'node:child_process';
import {fileURLToPath} from 'node:url';
import path from 'node:path';
const root=fileURLToPath(new URL('../../',import.meta.url));
async function collect(directory){
 const entries=await readdir(directory,{withFileTypes:true});
 return (await Promise.all(entries.map(entry=>entry.isDirectory()?collect(path.join(directory,entry.name)):/\.(spec|test)\.tsx?$/.test(entry.name)?[path.join(directory,entry.name)]:[]))).flat();
}
const files=(await collect(path.join(root,'src'))).map(file=>path.relative(root,file).split(path.sep).join('/')).sort();
const child=spawn(process.execPath,['--import',new URL('./register.mjs',import.meta.url).href,'--import','tsx','--test','--test-concurrency=2',...files],{cwd:root,stdio:'inherit',windowsHide:true});
child.on('error',error=>{console.error(error.message);process.exitCode=1;});
child.on('exit',code=>{process.exitCode=code??1;});
