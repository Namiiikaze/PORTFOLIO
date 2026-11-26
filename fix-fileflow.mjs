import { readFileSync, writeFileSync } from 'fs'
const p = 'motion-studio/fileflow.html'
let s = readFileSync(p,'utf8')
let js = s.slice(s.indexOf('<script type="module">')+25, s.indexOf('</script>'))
// strip import for syntax check
let check = js.replace(/import[^\n]*\n/, '')
// try to parse and find brace mismatch by checking PROBLEM block nesting
// Dump the segment around PROBLEM→SOLUTION to see nesting
const a = s.split('\n')
for(let i=49;i<96;i++) console.log(String(i+1).padStart(3,':')+a[i].slice(0,300))

// Check brace balance properly with a JS parser ignoring strings
function braceBalance(code){
  let depth=0,inS=false,q='',esc=false
  const stack=[]
  for(let i=0;i<code.length;i++){
    const ch=code[i]
    if(inS){
      if(esc) esc=false
      else if(ch==='\\') esc=true
      else if(ch===q) inS=false
      continue
    }
    if(ch==="'"||ch==='"'||ch==='`'){inS=true;q=ch;continue}
    if(ch==='{') depth++
    if(ch==='}') depth--
    if(ch==='/'&&code[i+1]==='/'){ // skip line comment
      while(i<code.length && code[i]!=='\n') i++
    }
  }
  return depth
}
console.log('balance check js', braceBalance(check))
// Now attempt new Function
try{ new Function(check); console.log('syntax ok')}catch(e){ console.log('syntax ERR',e.message); console.log(e.stack.slice(0,1200)) }

// Print the exact PROBLEM->TOOLS region char slice for manual inspection
const idx = s.indexOf('// PROBLEM')
console.log('---PROBLEM region raw---')
console.log(s.slice(idx, idx+7000))
