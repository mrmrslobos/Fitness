import { useState, useEffect } from "react";

// localStorage wrapper (drop-in replacement for Claude's window.storage)
const storage = {
  get: (key) => {
    try { const v = localStorage.getItem(key); return v ? { value: v } : null; } catch { return null; }
  },
  set: (key, value) => {
    try { localStorage.setItem(key, value); return true; } catch { return false; }
  },
  list: (prefix) => {
    try { return { keys: Object.keys(localStorage).filter(k => k.startsWith(prefix)) }; } catch { return { keys: [] }; }
  }
};

const SCHEDULE = { 0:'rest', 1:'strength', 2:'cardio', 3:'strength', 4:'cardio', 5:'strength', 6:'cardio' };
const DAY_NAMES = ['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'];
const MONTH_NAMES = ['Jan','Feb','Mar','Apr','May','Jun','Jul','Aug','Sep','Oct','Nov','Dec'];

const EXERCISES = [
  { id:'goblet', name:'Goblet Squat',        detail:'Dumbbell · 45 sec', icon:'🏋️' },
  { id:'pushup', name:'Push-ups',             detail:'Bodyweight · 45 sec', icon:'💪' },
  { id:'rdl',    name:'Romanian Deadlift',    detail:'Dumbbell · 45 sec', icon:'⚡' },
  { id:'row',    name:'Bent-Over Row',        detail:'Dumbbell · 45 sec', icon:'🔄' },
  { id:'plank',  name:'Plank Hold',           detail:'Bodyweight · 30 sec', icon:'🔥' },
  { id:'press',  name:'Shoulder Press',       detail:'Dumbbell · 45 sec', icon:'🎯' },
];

const SETS_PER_EXERCISE = 3;
const TOTAL_SETS = EXERCISES.length * SETS_PER_EXERCISE;

function getDateKey(date) { return date.toISOString().split('T')[0]; }

export default function App() {
  const [tab, setTab]               = useState('today');
  const [loading, setLoading]       = useState(true);
  const [todayData, setTodayData]   = useState(null);
  const [history, setHistory]       = useState([]);
  const [weights, setWeights]       = useState([]);
  const [weightInput, setWeightInput] = useState('');
  const [cardioType, setCardioType] = useState('walk');
  const [cardioDuration, setCardioDuration] = useState('');
  const [toast, setToast]           = useState('');

  const today       = new Date();
  const todayKey    = `workout:${getDateKey(today)}`;
  const dayOfWeek   = today.getDay();
  const workoutType = SCHEDULE[dayOfWeek];

  const buildInitialToday = (type) => {
    if (type === 'strength') return { type:'strength', sets: Object.fromEntries(EXERCISES.map(e => [e.id, [false,false,false]])), completed:false };
    if (type === 'cardio')   return { type:'cardio', duration:null, cardioType:'walk', completed:false };
    return { type:'rest', completed:true };
  };

  useEffect(() => {
    // Load today
    const r = storage.get(todayKey);
    setTodayData(r ? JSON.parse(r.value) : buildInitialToday(workoutType));

    // Load history
    const keys = storage.list('workout:');
    const items = (keys?.keys || [])
      .filter(k => k !== todayKey)
      .map(k => { const r = storage.get(k); return r ? { key:k, ...JSON.parse(r.value) } : null; })
      .filter(Boolean)
      .sort((a,b) => b.key.localeCompare(a.key))
      .slice(0, 30);
    setHistory(items);

    // Load weights
    const wr = storage.get('forge-weights');
    if (wr) setWeights(JSON.parse(wr.value));

    setLoading(false);
  }, []);

  const saveToday = (data) => {
    setTodayData(data);
    storage.set(todayKey, JSON.stringify(data));
  };

  const showToast = (msg) => { setToast(msg); setTimeout(() => setToast(''), 2800); };

  const toggleSet = (exId, idx) => {
    if (todayData?.completed) return;
    const newSets = { ...todayData.sets, [exId]: todayData.sets[exId].map((v,i) => i===idx ? !v : v) };
    saveToday({ ...todayData, sets:newSets });
  };

  const completeStrength = () => {
    saveToday({ ...todayData, completed:true, completedAt:new Date().toISOString() });
    showToast('Workout complete! You showed up 🔥');
  };

  const completeCardio = () => {
    if (!cardioDuration) return;
    saveToday({ ...todayData, duration:parseInt(cardioDuration), cardioType, completed:true, completedAt:new Date().toISOString() });
    showToast(`${cardioDuration} min ${cardioType} logged! 💪`);
  };

  const logWeight = () => {
    const w = parseFloat(weightInput);
    if (!w || isNaN(w)) return;
    const entry = { date:getDateKey(today), weight:w };
    const updated = [entry, ...weights.filter(x => x.date !== entry.date)].sort((a,b) => b.date.localeCompare(a.date)).slice(0, 60);
    setWeights(updated); setWeightInput('');
    storage.set('forge-weights', JSON.stringify(updated));
    showToast('Weight saved!');
  };

  const completedSets = todayData?.type === 'strength'
    ? Object.values(todayData.sets || {}).flat().filter(Boolean).length : 0;
  const progress = Math.round((completedSets / TOTAL_SETS) * 100);

  const streak = (() => {
    let s = 0;
    const cur = new Date(today);
    if (todayData?.completed) { s=1; cur.setDate(cur.getDate()-1); }
    for (let i=0; i<60; i++) {
      const k = `workout:${getDateKey(cur)}`;
      const e = history.find(h => h.key===k);
      if (e?.completed) { s++; cur.setDate(cur.getDate()-1); } else break;
    }
    return s;
  })();

  const S = {
    app:        { background:'#0A0A0C', minHeight:'100vh', color:'#F0F0F0', fontFamily:"'Nunito', sans-serif", paddingBottom:72, maxWidth:480, margin:'0 auto' },
    header:     { background:'#0F0F12', borderBottom:'1px solid #1E1E24', padding:'14px 20px', display:'flex', justifyContent:'space-between', alignItems:'center', position:'sticky', top:0, zIndex:10 },
    title:      { fontFamily:"'Barlow Condensed', sans-serif", fontSize:30, fontWeight:800, letterSpacing:2, color:'#F97316', textTransform:'uppercase', lineHeight:1 },
    sub:        { fontSize:9, letterSpacing:3, color:'#555', textTransform:'uppercase', fontWeight:700, marginTop:1 },
    streak:     { background:'linear-gradient(135deg,#F97316,#FB923C)', color:'#000', borderRadius:20, padding:'5px 14px', fontWeight:800, fontSize:13, display:'flex', alignItems:'center', gap:4 },
    content:    { padding:'20px 16px' },
    card:       { background:'#141417', border:'1px solid #1E1E24', borderRadius:16, padding:16, marginBottom:10 },
    sectionTitle:{ fontFamily:"'Barlow Condensed', sans-serif", fontSize:22, fontWeight:700, color:'#fff', letterSpacing:0.5, marginBottom:12, textTransform:'uppercase' },
    btn:        { width:'100%', padding:15, borderRadius:12, border:'none', fontFamily:"'Barlow Condensed', sans-serif", fontSize:20, fontWeight:700, letterSpacing:1, textTransform:'uppercase', cursor:'pointer', background:'linear-gradient(135deg,#F97316,#FB923C)', color:'#000', marginTop:8 },
    btnOff:     { background:'#1E1E24', color:'#444', cursor:'not-allowed' },
    input:      { width:'100%', background:'#0F0F12', border:'1px solid #2A2A32', borderRadius:10, padding:'12px 14px', color:'#fff', fontSize:15, fontFamily:"'Nunito', sans-serif", outline:'none' },
    nav:        { position:'fixed', bottom:0, left:'50%', transform:'translateX(-50%)', width:'100%', maxWidth:480, background:'#0F0F12', borderTop:'1px solid #1E1E24', display:'flex' },
    navBtn:     { flex:1, padding:'10px 0 12px', background:'none', border:'none', cursor:'pointer', color:'#555', fontSize:10, fontFamily:"'Nunito', sans-serif", fontWeight:700, display:'flex', flexDirection:'column', alignItems:'center', gap:3, letterSpacing:0.5, textTransform:'uppercase' },
    navActive:  { color:'#F97316' },
    done:       { background:'#0F1F0F', border:'1px solid #1A3A1A', borderRadius:16, padding:20, textAlign:'center', marginBottom:12 },
    toast:      { position:'fixed', top:70, left:'50%', transform:'translateX(-50%)', background:'#1A3A1A', border:'1px solid #2D5A2D', color:'#6EE77F', borderRadius:30, padding:'10px 24px', fontWeight:700, fontSize:13, zIndex:100, whiteSpace:'nowrap', pointerEvents:'none' },
  };

  const workoutBadge = {
    strength:{ bg:'#1F1007', color:'#F97316', border:'#F97316', label:'🔥 Strength Day' },
    cardio:  { bg:'#071420', color:'#38BDF8', border:'#38BDF8', label:'🏃 Cardio Day' },
    rest:    { bg:'#111',    color:'#888',    border:'#333',    label:'😴 Rest Day' },
  }[workoutType];

  // ── TODAY ──
  const renderToday = () => (
    <div>
      <div style={{ marginBottom:20 }}>
        <div style={{ fontFamily:"'Barlow Condensed', sans-serif", fontSize:34, fontWeight:800, lineHeight:1, color:'#fff' }}>{DAY_NAMES[dayOfWeek]}</div>
        <div style={{ color:'#555', fontSize:13, marginTop:2 }}>{today.getDate()} {MONTH_NAMES[today.getMonth()]} {today.getFullYear()}</div>
        <div style={{ display:'inline-block', marginTop:10, padding:'4px 14px', borderRadius:20, fontSize:12, fontWeight:700, letterSpacing:1, textTransform:'uppercase', background:workoutBadge.bg, color:workoutBadge.color, border:`1px solid ${workoutBadge.border}` }}>{workoutBadge.label}</div>
      </div>

      {workoutType === 'rest' && (
        <div style={S.done}>
          <div style={{ fontSize:44, marginBottom:8 }}>😴</div>
          <div style={{ fontFamily:"'Barlow Condensed', sans-serif", fontSize:26, fontWeight:700, color:'#6EE77F' }}>Rest Day — Earned It</div>
          <div style={{ color:'#666', fontSize:13, marginTop:6 }}>Recovery is training. Sleep well, hydrate, and come back tomorrow.</div>
        </div>
      )}

      {workoutType === 'strength' && todayData && (
        <>
          {todayData.completed ? (
            <div style={S.done}>
              <div style={{ fontSize:44, marginBottom:8 }}>🔥</div>
              <div style={{ fontFamily:"'Barlow Condensed', sans-serif", fontSize:26, fontWeight:700, color:'#6EE77F' }}>Workout Done!</div>
              <div style={{ color:'#666', fontSize:13, marginTop:4 }}>{completedSets}/{TOTAL_SETS} sets completed</div>
            </div>
          ) : (
            <>
              <div style={{ background:'#1A1A1F', borderRadius:6, height:5, overflow:'hidden', marginBottom:4 }}>
                <div style={{ height:'100%', width:`${progress}%`, background:'linear-gradient(90deg,#F97316,#FB923C)', borderRadius:6, transition:'width 0.3s' }} />
              </div>
              <div style={{ color:'#555', fontSize:11, textAlign:'right', marginTop:4, marginBottom:12 }}>{completedSets} / {TOTAL_SETS} sets · {progress}%</div>
            </>
          )}

          <div style={{ fontFamily:"'Barlow Condensed', sans-serif", fontSize:18, fontWeight:700, color:'#888', letterSpacing:1, textTransform:'uppercase', marginBottom:10 }}>3-Round Circuit · 45sec on / 15sec rest</div>

          {EXERCISES.map(ex => {
            const sets = todayData.sets?.[ex.id] || [false,false,false];
            const allDone = sets.every(Boolean);
            return (
              <div key={ex.id} style={{ ...S.card, border:allDone?'1px solid #2D5A1A':'1px solid #1E1E24', background:allDone?'#0F1F0A':'#141417' }}>
                <div style={{ display:'flex', alignItems:'center', justifyContent:'space-between' }}>
                  <div style={{ flex:1 }}>
                    <div style={{ fontFamily:"'Barlow Condensed', sans-serif", fontSize:20, fontWeight:700, color:allDone?'#6EE77F':'#fff' }}>{ex.icon} {ex.name}</div>
                    <div style={{ color:'#555', fontSize:12, marginTop:1 }}>{ex.detail}</div>
                  </div>
                  <div style={{ display:'flex', gap:8 }}>
                    {sets.map((done,i) => (
                      <div key={i} onClick={() => toggleSet(ex.id, i)} style={{ width:38, height:38, borderRadius:8, border:done?'2px solid #F97316':'2px solid #2A2A32', background:done?'#F97316':'transparent', display:'flex', alignItems:'center', justifyContent:'center', cursor:todayData.completed?'default':'pointer', transition:'all 0.15s', fontSize:done?16:12, color:done?'#000':'#444', fontWeight:700 }}>
                        {done ? '✓' : i+1}
                      </div>
                    ))}
                  </div>
                </div>
              </div>
            );
          })}

          {!todayData.completed && (
            <button style={{ ...S.btn, ...(completedSets===0 ? S.btnOff : {}) }} onClick={completeStrength} disabled={completedSets===0}>
              Complete Workout
            </button>
          )}
        </>
      )}

      {workoutType === 'cardio' && todayData && (
        todayData.completed ? (
          <div style={S.done}>
            <div style={{ fontSize:44, marginBottom:8 }}>🏃</div>
            <div style={{ fontFamily:"'Barlow Condensed', sans-serif", fontSize:26, fontWeight:700, color:'#6EE77F' }}>Cardio Done!</div>
            <div style={{ color:'#666', fontSize:13, marginTop:4 }}>{todayData.duration} min · {todayData.cardioType}</div>
          </div>
        ) : (
          <div style={S.card}>
            <div style={{ fontFamily:"'Barlow Condensed', sans-serif", fontSize:20, fontWeight:700, color:'#fff', marginBottom:14 }}>Log Your Session</div>
            <div style={{ display:'flex', gap:8, marginBottom:16 }}>
              {['walk','run','interval'].map(t => (
                <button key={t} onClick={() => setCardioType(t)} style={{ flex:1, padding:'10px 4px', borderRadius:10, border:cardioType===t?'2px solid #38BDF8':'2px solid #2A2A32', background:cardioType===t?'#071420':'#0F0F12', color:cardioType===t?'#38BDF8':'#666', fontFamily:"'Nunito', sans-serif", fontSize:12, fontWeight:700, cursor:'pointer', textTransform:'capitalize' }}>
                  {t==='walk'?'🚶 Walk':t==='run'?'🏃 Run':'⚡ Intervals'}
                </button>
              ))}
            </div>
            <div style={{ marginBottom:14 }}>
              <div style={{ color:'#666', fontSize:12, fontWeight:700, letterSpacing:1, textTransform:'uppercase', marginBottom:6 }}>Duration (minutes)</div>
              <input type="number" placeholder="e.g. 30" value={cardioDuration} onChange={e => setCardioDuration(e.target.value)} style={S.input} />
            </div>
            <button style={{ ...S.btn, ...(cardioDuration?{}:S.btnOff), marginTop:0 }} onClick={completeCardio} disabled={!cardioDuration}>
              Log Session
            </button>
          </div>
        )
      )}
    </div>
  );

  // ── HISTORY ──
  const renderHistory = () => {
    const all = [...(todayData?.completed ? [{ key:todayKey, ...todayData }] : []), ...history];
    const totalCompleted = all.filter(w => w.completed && w.type !== 'rest').length;
    const totalCardio    = all.filter(w => w.type==='cardio' && w.completed).reduce((s,w) => s+(w.duration||0), 0);
    return (
      <div>
        <div style={S.sectionTitle}>History</div>
        <div style={{ display:'grid', gridTemplateColumns:'1fr 1fr', gap:10, marginBottom:16 }}>
          {[{label:'Total Workouts',value:totalCompleted,color:'#F97316'},{label:'Cardio Minutes',value:totalCardio,color:'#38BDF8'}].map(s => (
            <div key={s.label} style={{ ...S.card, textAlign:'center', padding:'14px 10px' }}>
              <div style={{ fontFamily:"'Barlow Condensed', sans-serif", fontSize:36, fontWeight:800, color:s.color, lineHeight:1 }}>{s.value}</div>
              <div style={{ color:'#555', fontSize:11, fontWeight:700, letterSpacing:1, textTransform:'uppercase', marginTop:4 }}>{s.label}</div>
            </div>
          ))}
        </div>
        {all.length === 0 ? (
          <div style={{ color:'#444', textAlign:'center', padding:40, fontSize:14 }}>Complete today's workout to start your history.</div>
        ) : all.map(w => {
          const dateStr = (w.key||'').replace('workout:','');
          const d = new Date(dateStr+'T12:00:00');
          const typeColor = w.type==='strength'?'#F97316':w.type==='cardio'?'#38BDF8':'#555';
          const typeLabel = w.type==='strength'?'🔥 Strength':w.type==='cardio'?'🏃 Cardio':'😴 Rest';
          const sets = w.type==='strength' ? Object.values(w.sets||{}).flat().filter(Boolean).length : null;
          return (
            <div key={w.key} style={{ ...S.card, display:'flex', justifyContent:'space-between', alignItems:'center', padding:'12px 16px' }}>
              <div>
                <div style={{ fontFamily:"'Barlow Condensed', sans-serif", fontSize:18, fontWeight:700, color:'#fff' }}>{DAY_NAMES[d.getDay()]}, {d.getDate()} {MONTH_NAMES[d.getMonth()]}</div>
                <div style={{ color:typeColor, fontSize:12, fontWeight:700, marginTop:2 }}>{typeLabel}</div>
              </div>
              <div style={{ textAlign:'right' }}>
                {w.completed && <div style={{ color:'#6EE77F', fontSize:11, fontWeight:700, letterSpacing:1 }}>✓ DONE</div>}
                {sets!==null && <div style={{ color:'#555', fontSize:11, marginTop:2 }}>{sets}/{TOTAL_SETS} sets</div>}
                {w.type==='cardio' && w.duration && <div style={{ color:'#555', fontSize:11 }}>{w.duration} min</div>}
              </div>
            </div>
          );
        })}
      </div>
    );
  };

  // ── BODY ──
  const renderBody = () => {
    const latest   = weights[0];
    const previous = weights[1];
    const first    = weights[weights.length-1];
    const diff     = latest && previous ? (latest.weight - previous.weight).toFixed(1) : null;
    const totalLost= latest && first && first!==latest ? (first.weight - latest.weight).toFixed(1) : null;
    return (
      <div>
        <div style={S.sectionTitle}>Body Weight</div>
        <div style={S.card}>
          <div style={{ fontFamily:"'Barlow Condensed', sans-serif", fontSize:18, fontWeight:700, color:'#fff', marginBottom:12 }}>Log Weight</div>
          <div style={{ display:'flex', gap:10 }}>
            <input type="number" step="0.1" placeholder="kg — e.g. 88.5" value={weightInput} onChange={e => setWeightInput(e.target.value)} style={{ ...S.input, flex:1 }} onKeyDown={e => e.key==='Enter' && logWeight()} />
            <button onClick={logWeight} style={{ background:'linear-gradient(135deg,#F97316,#FB923C)', border:'none', borderRadius:10, padding:'12px 20px', color:'#000', fontWeight:800, cursor:'pointer', fontFamily:"'Barlow Condensed', sans-serif", fontSize:18, whiteSpace:'nowrap' }}>LOG</button>
          </div>
        </div>

        {latest && (
          <div style={{ ...S.card, textAlign:'center', padding:'24px 16px' }}>
            <div style={{ color:'#555', fontSize:11, fontWeight:700, letterSpacing:2, textTransform:'uppercase', marginBottom:6 }}>Current Weight</div>
            <div style={{ fontFamily:"'Barlow Condensed', sans-serif", fontSize:56, fontWeight:800, color:'#F97316', lineHeight:1 }}>{latest.weight}<span style={{ fontSize:24, color:'#555' }}>kg</span></div>
            {diff !== null && (
              <div style={{ marginTop:10, color:parseFloat(diff)<0?'#6EE77F':parseFloat(diff)>0?'#EF4444':'#888', fontWeight:700, fontSize:14 }}>
                {parseFloat(diff)>0?'▲':parseFloat(diff)<0?'▼':'→'} {Math.abs(diff)}kg from last entry
              </div>
            )}
            {totalLost!==null && parseFloat(totalLost)>0 && (
              <div style={{ marginTop:6, color:'#6EE77F', fontSize:13, fontWeight:700 }}>▼ {totalLost}kg total lost 🎉</div>
            )}
          </div>
        )}

        {weights.length > 1 && (
          <>
            <div style={{ ...S.sectionTitle, fontSize:17, marginTop:4 }}>Log History</div>
            {weights.slice(0,12).map((w,i) => {
              const prev = weights[i+1];
              const d = prev ? parseFloat((w.weight-prev.weight).toFixed(1)) : 0;
              return (
                <div key={w.date} style={{ ...S.card, display:'flex', justifyContent:'space-between', alignItems:'center', padding:'10px 16px', marginBottom:6 }}>
                  <div style={{ color:'#888', fontSize:13 }}>{w.date}</div>
                  <div style={{ display:'flex', alignItems:'center', gap:14 }}>
                    {prev && <div style={{ fontSize:12, fontWeight:700, color:d<0?'#6EE77F':d>0?'#EF4444':'#555' }}>{d>0?`+${d}`:d}kg</div>}
                    <div style={{ fontFamily:"'Barlow Condensed', sans-serif", fontSize:20, fontWeight:700, color:'#fff' }}>{w.weight}kg</div>
                  </div>
                </div>
              );
            })}
          </>
        )}
      </div>
    );
  };

  return (
    <>
      <style>{`@import url('https://fonts.googleapis.com/css2?family=Barlow+Condensed:wght@600;700;800&family=Nunito:wght@400;600;700;800&display=swap');*{box-sizing:border-box;margin:0;padding:0;}body{background:#0A0A0C;}input:focus{border-color:#F97316!important;}input[type=number]::-webkit-inner-spin-button{opacity:0.5;}`}</style>
      <div style={S.app}>
        {toast && <div style={S.toast}>{toast}</div>}

        <div style={S.header}>
          <div>
            <div style={S.title}>FORGE</div>
            <div style={S.sub}>Your Training App</div>
          </div>
          <div style={S.streak}>🔥 {streak} day{streak!==1?'s':''}</div>
        </div>

        <div style={S.content}>
          {tab==='today'   && renderToday()}
          {tab==='history' && renderHistory()}
          {tab==='body'    && renderBody()}
        </div>

        <div style={S.nav}>
          {[{id:'today',icon:'⚡',label:'Today'},{id:'history',icon:'📋',label:'History'},{id:'body',icon:'⚖️',label:'Body'}].map(n => (
            <button key={n.id} style={{ ...S.navBtn, ...(tab===n.id ? S.navActive : {}) }} onClick={() => setTab(n.id)}>
              <span style={{ fontSize:22 }}>{n.icon}</span>
              {n.label}
            </button>
          ))}
        </div>
      </div>
    </>
  );
}
