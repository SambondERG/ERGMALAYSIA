<!DOCTYPE html>
<html lang="en">
  <head>
    <meta charset="UTF-8" />
    <meta name="viewport" content="width=device-width, initial-scale=1.0" />
    <meta name="theme-color" content="#111827" />
    <title>Team Timeclock</title>
    <link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/tailwindcss@3.3.3/dist/tailwind.min.css" />
    <!-- Manifest (data URL) so no extra files needed -->
    <link rel="manifest" id="app-manifest-link" />
  </head>
  <body class="min-h-screen bg-gray-50 flex flex-col items-center justify-center p-6">
    <main class="w-full max-w-4xl bg-white rounded-3xl shadow-xl p-8 border border-gray-200">
      <header class="flex items-center justify-between mb-6">
        <div class="flex items-center gap-3">
          <div class="h-10 w-10 rounded-2xl bg-gradient-to-br from-blue-500 to-teal-400 shadow-lg"></div>
          <div>
            <h1 class="text-2xl font-bold text-gray-900">Team Timeclock</h1>
            <p class="text-gray-500 text-sm">Employee sign in/out · local-only prototype</p>
          </div>
        </div>
        <button id="installBtn" class="hidden rounded-xl px-3 py-2 border border-gray-300 text-gray-800">Install app</button>
      </header>

      <section id="timeclock" class="space-y-6">
        <div>
          <h2 class="text-lg font-semibold">Sign In / Out</h2>
          <p class="text-sm text-gray-500 mb-3">Select employee and clock in/out</p>
          <div class="grid gap-3">
            <select id="employeeSelect" class="rounded-xl border border-gray-300 px-3 py-2"></select>
            <input id="jobInput" placeholder="Job code / site (optional)" class="rounded-xl border border-gray-300 px-3 py-2" />
            <input id="noteInput" placeholder="Note (optional)" class="rounded-xl border border-gray-300 px-3 py-2" />
            <div class="flex gap-2">
              <button id="clockInBtn" class="rounded-xl px-4 py-2 bg-emerald-600 text-white">Clock In</button>
              <button id="clockOutBtn" class="rounded-xl px-4 py-2 bg-rose-600 text-white">Clock Out</button>
            </div>
          </div>
        </div>

        <div>
          <h2 class="text-lg font-semibold">Today's Entries</h2>
          <table id="entriesTable" class="w-full text-sm border border-gray-200 rounded-xl">
            <thead class="bg-gray-100">
              <tr>
                <th class="p-2 text-left">Employee</th>
                <th class="p-2 text-left">Job</th>
                <th class="p-2 text-left">In</th>
                <th class="p-2 text-left">Out</th>
                <th class="p-2 text-left">Hours</th>
                <th class="p-2 text-left">Note</th>
              </tr>
            </thead>
            <tbody></tbody>
          </table>
        </div>

        <div class="flex justify-between mt-4">
          <p class="text-sm text-gray-600">Total hours: <span id="totalHours">0.00</span></p>
          <div class="flex gap-2">
            <button id="exportCsvBtn" class="rounded-xl px-3 py-2 border border-gray-300 bg-white text-gray-700 shadow-sm">Export CSV</button>
            <a id="reloadForUpdate" class="hidden rounded-xl px-3 py-2 border border-amber-400 bg-amber-50 text-amber-800" href="#">Update ready – Reload</a>
          </div>
        </div>
      </section>
    </main>

    <script>
      // ==============================
      // PWA manifest (data URL)
      // ==============================
      (function attachManifest(){
        const manifest = {
          name: "Team Timeclock",
          short_name: "Timeclock",
          description: "Clock in/out with 15-minute rounding and CSV export.",
          start_url: ".",
          display: "standalone",
          background_color: "#ffffff",
          theme_color: "#111827",
          icons: [
            { src: "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 128 128'%3E%3Crect width='128' height='128' rx='24' fill='%23111827'/%3E%3Cpath d='M32 72h64v8H32zm0-24h64v8H32z' fill='%23ffffff'/%3E%3Ccircle cx='44' cy='44' r='10' fill='%23ffffff'/%3E%3Ccircle cx='84' cy='92' r='10' fill='%2310b981'/%3E%3C/svg%3E", sizes: "192x192", type: "image/svg+xml", purpose: "any maskable" },
            { src: "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 256 256'%3E%3Crect width='256' height='256' rx='48' fill='%23111827'/%3E%3Cpath d='M48 144h160v16H48zm0-48h160v16H48z' fill='%23ffffff'/%3E%3Ccircle cx='76' cy='88' r='20' fill='%23ffffff'/%3E%3Ccircle cx='168' cy='184' r='20' fill='%2310b981'/%3E%3C/svg%3E", sizes: "512x512", type: "image/svg+xml", purpose: "any maskable" }
          ]
        };
        const link = document.getElementById('app-manifest-link');
        const blob = new Blob([JSON.stringify(manifest)], {type: 'application/manifest+json'});
        link.href = URL.createObjectURL(blob);
      })();

      // ==============================
      // Data + UI
      // ==============================
      const EMP_KEY = '__times.employees';
      const ENT_KEY = '__times.entries';

      function uid() { return Math.random().toString(36).slice(2, 10); }
      function load(key, fallback) { try { const raw = localStorage.getItem(key); return raw ? JSON.parse(raw) : fallback; } catch { return fallback; } }
      function save(key, value) { localStorage.setItem(key, JSON.stringify(value)); }
      function fmt(d) { return new Date(d).toLocaleString(); }
      function round15(ms) { const f = 15*60*1000; return Math.round(ms/f)*f; }
      function durationMs(i,o){ if(!i||!o)return 0; return round15(new Date(o)-new Date(i)); }

      const employees = load(EMP_KEY, [{id: uid(), name: 'Alice'}, {id: uid(), name: 'Bob'}]);
      const entries = load(ENT_KEY, []);

      const employeeSelect = document.getElementById('employeeSelect');
      const jobInput = document.getElementById('jobInput');
      const noteInput = document.getElementById('noteInput');
      const clockInBtn = document.getElementById('clockInBtn');
      const clockOutBtn = document.getElementById('clockOutBtn');
      const entriesTable = document.getElementById('entriesTable').querySelector('tbody');
      const totalHours = document.getElementById('totalHours');

      function renderEmployees() {
        employeeSelect.innerHTML = employees.map(e => `<option value="${e.id}">${e.name}</option>`).join('');
      }
      function renderEntries() {
        entriesTable.innerHTML = entries.map(e => {
          const hrs = e.outAt ? (durationMs(e.inAt,e.outAt)/1000/60/60).toFixed(2) : '';
          return `<tr class='border-t'><td class='p-2'>${employees.find(x=>x.id===e.employeeId)?.name||'?'}</td><td class='p-2'>${e.job||''}</td><td class='p-2'>${fmt(e.inAt)}</td><td class='p-2'>${e.outAt?fmt(e.outAt):''}</td><td class='p-2'>${hrs}</td><td class='p-2'>${(e.note||'')}</td></tr>`;
        }).join('');
        const total = entries.reduce((a,e)=>a+durationMs(e.inAt,e.outAt),0)/1000/60/60;
        totalHours.textContent = total.toFixed(2);
      }
      function clockIn(){
        const emp = employeeSelect.value;
        if(entries.some(e=>e.employeeId===emp && !e.outAt))return alert('Already clocked in.');
        entries.unshift({id:uid(),employeeId:emp,inAt:new Date().toISOString(),outAt:null,job:jobInput.value.trim(),note:noteInput.value.trim()});
        save(ENT_KEY,entries); jobInput.value=''; noteInput.value=''; renderEntries();
      }
      function clockOut(){
        const emp = employeeSelect.value;
        const cur = entries.find(e=>e.employeeId===emp && !e.outAt);
        if(!cur)return alert('Not clocked in.');
        cur.outAt=new Date().toISOString(); save(ENT_KEY,entries); renderEntries();
      }
      function exportCsv(){
        const headers=['employee','job','in','out','hours','note'];
        const rows=entries.map(e=>{
          const hrs=e.outAt?(durationMs(e.inAt,e.outAt)/1000/60/60).toFixed(2):'';
          const vals=[employees.find(x=>x.id===e.employeeId)?.name||'?',e.job||'',e.inAt,e.outAt||'',hrs,(e.note||'').replaceAll('
',' ')];
          return vals.map(v=>`"${String(v).replaceAll('"','""')}"`).join(',');
        });
        const csv=[headers.join(','),...rows].join('
');
        const blob=new Blob([csv],{type:'text/csv;charset=utf-8;'});
        const a=document.createElement('a');
        a.href=URL.createObjectURL(blob); a.download='timeclock.csv'; a.click();
      }

      clockInBtn.addEventListener('click',clockIn);
      clockOutBtn.addEventListener('click',clockOut);
      document.getElementById('exportCsvBtn').addEventListener('click',exportCsv);

      renderEmployees();
      renderEntries();

      // ==============================
      // Service Worker (inline -> Blob URL)
      // ==============================
      if('serviceWorker' in navigator){
        const SW = `const CACHE='timeclock-v1';
self.addEventListener('install',e=>{e.waitUntil(caches.open(CACHE).then(c=>c.addAll(['./'])))});
self.addEventListener('activate',e=>{e.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(k=>k!==CACHE).map(k=>caches.delete(k)) )))});
self.addEventListener('fetch',e=>{const req=e.request; if(req.method!=='GET') return; e.respondWith(caches.match(req).then(cached=>cached||fetch(req).then(res=>{const copy=res.clone(); caches.open(CACHE).then(c=>c.put(req,copy)); return res;}).catch(()=>caches.match('./'))));});`;
        const blob = new Blob([SW], {type: 'text/javascript'});
        const swUrl = URL.createObjectURL(blob);
        navigator.serviceWorker.register(swUrl).then(reg=>{
          if(reg.waiting){ document.getElementById('reloadForUpdate').classList.remove('hidden'); }
          reg.addEventListener('updatefound',()=>{
            const nw = reg.installing;
            nw?.addEventListener('statechange',()=>{ if(nw.state==='installed' && navigator.serviceWorker.controller){ document.getElementById('reloadForUpdate').classList.remove('hidden'); } });
          });
        });
      }

      // Update button
      document.getElementById('reloadForUpdate').addEventListener('click', (e)=>{ e.preventDefault(); location.reload(); });

      // Install prompt handling
      let deferredPrompt=null;
      window.addEventListener('beforeinstallprompt',(e)=>{
        e.preventDefault(); deferredPrompt=e; document.getElementById('installBtn').classList.remove('hidden');
      });
      document.getElementById('installBtn').addEventListener('click', async ()=>{
        if(!deferredPrompt) return; deferredPrompt.prompt(); await deferredPrompt.userChoice; deferredPrompt=null; document.getElementById('installBtn').classList.add('hidden');
      });
    </script>
  </body>
</html>
