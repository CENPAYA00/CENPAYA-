import { useCallback, useEffect, useState } from 'react';
import { AlertTriangle, CheckCircle2, RefreshCw, ShieldAlert, XCircle } from 'lucide-react';
import { cenpayaGatewayRequest } from '../../lib/supabaseWorkerApi';

type ModerationFlag = {
 id:string; target_type:string; target_id:string; target_user_id:string|null; source:string;
 category:string|null; severity:string; excerpt:string|null; status:string; attempts:number;
 ai_confidence:number|null; ai_reason:string|null; ai_model:string|null; review_note:string|null; created_at:string;
};
const statuses=['open','pending_ai','advisory','dismissed','actioned','all'];
const label=(value:string|null|undefined)=>String(value||'unknown').replace(/_/g,' ').replace(/\\b\\w/g,c=>c.toUpperCase());
const date=(value:string)=>{const d=new Date(value);return Number.isNaN(d.getTime())?'—':d.toLocaleString();};

export default function AdminModeration(){
 const [status,setStatus]=useState('open');
 const [flags,setFlags]=useState<ModerationFlag[]>([]);
 const [loading,setLoading]=useState(true);
 const [busy,setBusy]=useState<string|null>(null);
 const [error,setError]=useState('');
 const [notice,setNotice]=useState('');
 const load=useCallback(async()=>{
  setLoading(true);setError('');
  try{const result=await cenpayaGatewayRequest<{data:ModerationFlag[]}>('/api/v1/admin/moderation/flags?status='+encodeURIComponent(status)+'&limit=150');setFlags(Array.isArray(result.data)?result.data:[]);}
  catch(e:any){setError(e?.message||'Could not load moderation queue.');}
  finally{setLoading(false);}
 },[status]);
 useEffect(()=>{void load();},[load]);
 const decide=async(flag:ModerationFlag,decision:'dismissed'|'actioned')=>{
  const note=window.prompt(decision==='actioned'?'Optional note explaining the action:':'Optional dismissal note:');if(note===null)return;
  setBusy(flag.id);setError('');setNotice('');
  try{await cenpayaGatewayRequest<{success:boolean}>('/api/v1/admin/moderation/flags/'+flag.id,{method:'PATCH',body:JSON.stringify({decision,note})});setNotice('Moderation flag '+decision+'.');await load();}
  catch(e:any){setError(e?.message||'Could not save moderation decision.');}
  finally{setBusy(null);}
 };
 return <div className="space-y-4">
  <div className="flex items-start justify-between gap-3"><div><h2 className="text-[22px] font-bold text-[#0a3d2b] dark:text-white">Content moderation</h2><p className="text-[12px] text-[#6f8077] mt-1">Review Gemini and keyword-screening results. AI-written labels are advisory only.</p></div>
   <button onClick={()=>void load()} disabled={loading} className="shrink-0 flex items-center gap-2 rounded-xl bg-white dark:bg-darkcard border border-[#e6ece8] dark:border-darkline px-3 py-2 text-[12px] font-semibold text-[#0a3d2b] dark:text-white disabled:opacity-50"><RefreshCw size={14} className={loading?'animate-spin':''}/> Refresh</button></div>
  <div className="flex flex-wrap gap-2">{statuses.map(s=><button key={s} onClick={()=>setStatus(s)} className={'px-3 py-2 rounded-full text-[11px] font-semibold border '+(status===s?'bg-[#12935a] text-white border-[#12935a]':'bg-white dark:bg-darkcard text-[#6f8077] border-[#e6ece8] dark:border-darkline')}>{label(s)}</button>)}</div>
  {error&&<div role="alert" className="rounded-xl bg-red-50 text-red-700 p-3 text-[12px]">{error}</div>}
  {notice&&<div role="status" className="rounded-xl bg-emerald-50 text-emerald-800 p-3 text-[12px]">{notice}</div>}
  {loading?<div className="p-8 text-center text-[13px] text-[#6f8077]">Loading moderation queue…</div>:
   flags.length===0?<div className="bg-white dark:bg-darkcard rounded-2xl p-8 text-center"><ShieldAlert size={28} className="mx-auto text-[#12935a] mb-2"/><p className="font-semibold text-[#0a3d2b] dark:text-white">No moderation items</p><p className="text-[12px] text-[#6f8077] mt-1">There are no flags in this view.</p></div>:
   <div className="space-y-3">{flags.map(flag=><article key={flag.id} className="bg-white dark:bg-darkcard rounded-2xl border border-[#e6ece8] dark:border-darkline p-4 shadow-sm">
    <div className="flex flex-wrap items-center justify-between gap-2"><div className="flex flex-wrap items-center gap-2"><span className={'text-[10px] font-bold uppercase px-2 py-1 rounded-full '+(flag.severity==='high'?'bg-red-100 text-red-700':'bg-amber-100 text-amber-800')}>{label(flag.severity)}</span><span className="text-[11px] font-semibold text-[#0a3d2b] dark:text-white">{label(flag.category)}</span><span className="text-[10px] text-[#6f8077]">{label(flag.source)}</span></div><span className="text-[10px] text-[#6f8077]">{label(flag.status)}</span></div>
    <div className="mt-3 text-[12px] text-[#26382e] dark:text-gray-200 whitespace-pre-wrap break-words">{flag.source==='gemini_image'?'Image asset: '+(flag.excerpt||'Unavailable'):(flag.excerpt||'No text excerpt supplied')}</div>
    <div className="mt-3 grid grid-cols-2 gap-2 text-[10px] text-[#6f8077]"><div>Target: <b>{label(flag.target_type)}</b></div><div>Attempts: <b>{flag.attempts??0}</b></div><div>AI confidence: <b>{flag.ai_confidence==null?'—':String(Math.round(flag.ai_confidence*100))+'%'}</b></div><div>Created: <b>{date(flag.created_at)}</b></div></div>
    {flag.ai_reason&&<div className="mt-3 rounded-lg bg-[#f5f8f6] dark:bg-darkbg p-3 text-[11px] text-[#506158] dark:text-gray-300"><b>Gemini review:</b> {flag.ai_reason}{flag.ai_model?' · '+flag.ai_model:''}</div>}
    {flag.source==='ai_text'&&<p className="mt-2 text-[10px] text-amber-700 flex items-center gap-1"><AlertTriangle size={12}/> Advisory only — never automatically penalises the user.</p>}
    {['open','pending_ai','advisory'].includes(flag.status)&&<div className="flex flex-wrap gap-2 mt-4"><button disabled={busy===flag.id} onClick={()=>void decide(flag,'dismissed')} className="flex items-center gap-1.5 rounded-lg border border-[#d8e3dc] dark:border-darkline px-3 py-2 text-[11px] font-semibold text-[#506158] disabled:opacity-50"><XCircle size={13}/> Dismiss</button><button disabled={busy===flag.id} onClick={()=>void decide(flag,'actioned')} className="flex items-center gap-1.5 rounded-lg bg-[#12935a] px-3 py-2 text-[11px] font-semibold text-white disabled:opacity-50"><CheckCircle2 size={13}/> Mark actioned</button></div>}
    {flag.review_note&&<p className="mt-2 text-[10px] text-[#6f8077]">Review note: {flag.review_note}</p>}
   </article>)}</div>}
 </div>;
}
