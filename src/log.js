// Local-only study log. No names. Random session code per page load.
const KEY='scsl_log',S=Math.random().toString(36).slice(2,6).toUpperCase();export const session=S;
const all=()=>{try{return JSON.parse(localStorage.getItem(KEY)||'[]')}catch{return[]}};
export function add(r){try{const a=all();a.push({session:S,time:new Date().toISOString(),...r});localStorage.setItem(KEY,JSON.stringify(a));}catch{}}
export const count=()=>all().length;
export function csv(){const a=all();const ks=[...new Set(a.flatMap(o=>Object.keys(o)))];const q=v=>`"${String(v??'').replace(/"/g,'""')}"`;return[ks.map(q).join(','),...a.map(o=>ks.map(k=>q(o[k])).join(','))].join('\n');}
export function download(){const b=new Blob([csv()],{type:'text/csv'}),l=document.createElement('a');l.href=URL.createObjectURL(b);l.download=`safety-lab-log-${S}.csv`;l.click();}
