(function(){
  var KEY='ysr_prayers_v1';
  function today(){ var d=new Date(); return d.getFullYear()+'-'+('0'+(d.getMonth()+1)).slice(-2)+'-'+('0'+d.getDate()).slice(-2); }
  function load(){ try{ var o=JSON.parse(localStorage.getItem(KEY)||'{}'); return o[today()]||{}; }catch(e){ return {}; } }
  function save(o){ try{ var all=JSON.parse(localStorage.getItem(KEY)||'{}'); all[today()]=o; localStorage.setItem(KEY,JSON.stringify(all)); }catch(e){} }
  function paint(){
    var st=load(), n=0;
    document.querySelectorAll('#deen-prayer-track button').forEach(function(b){
      var on=!!st[b.getAttribute('data-s')];
      if(on) n++;
      b.style.background = on ? 'linear-gradient(180deg,#ff7a2f,#e85c10)' : 'rgba(255,255,255,.05)';
      b.style.color = on ? '#1a1210' : '#c9bbb1';
      b.style.borderColor = on ? 'transparent' : 'rgba(255,255,255,.1)';
    });
    var c=document.getElementById('deen-prayer-count');
    if(c) c.textContent = n + ' / 5';
  }
  window.ysrPrayerToggle=function(btn){
    var st=load(), k=btn.getAttribute('data-s');
    st[k]=!st[k]; save(st); paint();
  };
  function setTimes(t){
    document.querySelectorAll('#deen-prayer-times [data-p]').forEach(function(el){
      var v=t[el.getAttribute('data-p')]; if(v) el.textContent=String(v).slice(0,5);
    });
  }
  function loadTimes(){
    var cached=null;
    try{ cached=JSON.parse(localStorage.getItem('ysr_prayer_times_v1')||'null'); }catch(e){}
    if(cached && cached.date===today() && cached.t){ setTimes(cached.t); return; }
    try{
      fetch('https://api.aladhan.com/v1/timingsByCity?city=Banha&country=Egypt&method=5')
        .then(function(r){ return r.json(); })
        .then(function(j){
          var t=j && j.data && j.data.timings; if(!t) return;
          setTimes(t);
          try{ localStorage.setItem('ysr_prayer_times_v1', JSON.stringify({date:today(),t:t})); }catch(e){}
        }).catch(function(){});
    }catch(e){}
  }
  document.addEventListener('DOMContentLoaded',function(){ setTimeout(function(){ paint(); loadTimes(); },1200); });
  window.ysrDeenPaint=paint;
})();
