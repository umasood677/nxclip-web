import test from 'node:test';
import assert from 'node:assert/strict';
import { canLoadLibraryPage, captureLibraryAnchor, restoreLibraryAnchor } from './libraryScroll';

test('scroll pagination respects request locks, errors and both end boundaries', () => {
  const ready = { loading:false,paging:false,error:'',hasMore:true,hasPrevious:true };
  assert.equal(canLoadLibraryPage(ready,'next'),true);
  assert.equal(canLoadLibraryPage(ready,'previous'),true);
  for (const change of [{loading:true},{paging:true},{error:'request failed'}]) {
    assert.equal(canLoadLibraryPage({...ready,...change},'next'),false);
    assert.equal(canLoadLibraryPage({...ready,...change},'previous'),false);
  }
  assert.equal(canLoadLibraryPage({...ready,hasMore:false},'next'),false);
  assert.equal(canLoadLibraryPage({...ready,hasPrevious:false},'previous'),false);
});

test('pruning or prepending pages preserves the visible card in the actual scrolling container', () => {
  const previousWindow = Object.getOwnPropertyDescriptor(globalThis,'window');
  const previousDocument = Object.getOwnPropertyDescriptor(globalThis,'document');
  const previousStyle = Object.getOwnPropertyDescriptor(globalThis,'getComputedStyle');
  const shifts: number[] = [];
  const body = {};
  const scroller = { parentElement:body,scrollHeight:6000,clientHeight:600,getBoundingClientRect:()=>({top:100,bottom:700}),scrollBy:({top}:{top:number})=>shifts.push(top) };
  const clipped = { dataset:{libraryKey:'clipped'},getBoundingClientRect:()=>({top:10,bottom:90}) };
  let top=150;
  const visible={ dataset:{libraryKey:'content:owned'},getBoundingClientRect:()=>({top,bottom:top+300}) };
  const root={parentElement:scroller,querySelectorAll:()=>[clipped,visible]} as unknown as HTMLElement;
  try {
    Object.defineProperty(globalThis,'window',{configurable:true,value:{innerHeight:900,scrollBy:()=>assert.fail('must scroll the content container')}});
    Object.defineProperty(globalThis,'document',{configurable:true,value:{body}});
    Object.defineProperty(globalThis,'getComputedStyle',{configurable:true,value:()=>({overflowY:'auto'})});
    const anchor=captureLibraryAnchor(root)!;
    assert.equal(anchor.key,'content:owned');
    top=-250; restoreLibraryAnchor(root,anchor); // An old page was evicted above the viewport.
    top=550; restoreLibraryAnchor(root,anchor); // An earlier page was prepended.
    assert.deepEqual(shifts,[-400,400]);
    top=150; restoreLibraryAnchor(root,anchor); assert.equal(shifts.length,2);
    restoreLibraryAnchor(root,{...anchor,key:'no-longer-mounted'}); assert.equal(shifts.length,2);
  } finally {
    for(const [key,descriptor] of [['window',previousWindow],['document',previousDocument],['getComputedStyle',previousStyle]] as const) {
      if(descriptor)Object.defineProperty(globalThis,key,descriptor);else Reflect.deleteProperty(globalThis,key);
    }
  }
});
